$(document).ready(async function () {

    // automatically clear sessionStorage on load
    Object.keys(sessionStorage).forEach((key) => {
        if (!key.startsWith('game_')) {
            sessionStorage.removeItem(key);
        }
    });
    console.log('Cleared sessionStorage (except game_*)');

    // Get values from URL string
    const urlParams = new URLSearchParams(window.location.search);

    // Function to randomly select a api server
    async function setRandomServer() {
        let serverArr = [];

        // Custom server url
        let apiServerUrl = (urlParams.get('apiServer') || '').toLowerCase().trim();

        if (apiServerUrl) {
            serverArr = [apiServerUrl];
        } else {
            serverArr = ["https://twitchapi.teklynk.com", "https://twitchapi.teklynk.dev", "https://twitchapi2.teklynk.dev"];
        }

        // set the api gateway servers 
        const servers = serverArr;

        // Shuffle the servers to try them in random order
        for (let i = servers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [servers[i], servers[j]] = [servers[j], servers[i]];
        }

        // Check the server status. If it is down, try the next server.
        for (const server of servers) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 3000);
                const response = await fetch(server, { method: 'HEAD', signal: controller.signal });
                clearTimeout(timeoutId);
                
                if (response.ok) {
                    return server;
                }
            } catch (error) {
                console.warn(`Server ${server} is unreachable. Trying next...`);
            }
        }
        return null;
    }

    // Call the function
    let apiServer = await setRandomServer();

    if (!apiServer) {
        console.error('All API Gateway servers are currently unreachable.');
        $("<div class='msg-error'>All API Gateway servers are currently unreachable. Please try again later.</div>").prependTo('body');
    }

    let getChannel;

    let shoutOutQueue = [];
    let isShoutOutPlaying = false;

    let titleText;

    let clipDetailsText;

    let indexClip = 0;

    let cmdArray = [];

    let client = '';

    let pendingFetches = {};

    let channelName = (urlParams.get('channel') || '').toLowerCase().trim();

    let showClip = urlParams.get('showClip') || '';

    let showMsg = urlParams.get('showMsg') || '';

    let showText = urlParams.get('showText') || '';

    let videoSize = (urlParams.get('videoSize') || '').trim();

    let showDetails = (urlParams.get('showDetails') || '').trim();

    let detailsText = (urlParams.get('detailsText') || '').trim();

    let showImage = urlParams.get('showImage') || '';

    let ref = urlParams.get('ref') || '';

    let modsOnly = urlParams.get('modsOnly') || '';

    let vipsOnly = urlParams.get('vipsOnly') || '';

    let timeOut = urlParams.get('timeOut') || '';

    let command = (urlParams.get('command') || '').trim();

    let customMsg = (urlParams.get('customMsg') || '').trim();

    let customTitle = (urlParams.get('customTitle') || '').trim();

    let positionText = (urlParams.get('customTextPosition') || 'top').trim();

    let detailsTextPosition = (urlParams.get('positionDetailsText') || 'bottom-left').trim();

    let dateRange = (urlParams.get('dateRange') || '').trim();

    let raided = (urlParams.get('raided') || '').trim();

    let raidCount = (urlParams.get('raidCount') || '').trim();

    let delay = (urlParams.get('delay') || '').trim();

    let themeOption = (urlParams.get('themeOption') || '').trim();

    let progressBarOption = (urlParams.get('progressBar') || '').trim();

    let profileBadge = (urlParams.get('profileBadge') || '').trim();

    let preferFeatured = (urlParams.get('preferFeatured') || '').trim();

    let cache = (urlParams.get('cache') || '').trim();

    let quality = (urlParams.get('quality') || '720').trim();
    
    // *** NEW: Clip Duration Filter Parameter ***
    let clipDuration = (urlParams.get('clipDuration') || '').trim();

    let clip_Id = '';

    let limit = "100";

    if (!raided) {
        raided = "false"; //default
    }

    if (!raidCount) {
        raidCount = "3"; //default
    }

    if (!delay) {
        delay = "0"; //default
    }

    if (!command) {
        command = 'so'; // default
    }

    if (!timeOut) {
        timeOut = 60; // default
    }

    if (!modsOnly) {
        modsOnly = 'true'; // default
    }

    if (!vipsOnly) {
        vipsOnly = 'true'; // default
    }

    if (!showText) {
        showText = 'true'; // default
    }

    if (!showDetails) {
        showDetails = "false"; //default
    }

    if (!showMsg) {
        showMsg = 'false'; // default
    }

    if (!showImage) {
        showImage = 'false'; // default
    }

    if (!preferFeatured) {
        preferFeatured = "false"; //default
    }

    if (!progressBarOption) {
        progressBarOption = 'true'; // default
    }

    if (!profileBadge) {
        profileBadge = 'false'; // default
    }

    if (clipDuration && !isNaN(parseInt(clipDuration)) && parseInt(clipDuration) > 0) {
        console.log(`Clip duration filter enabled: max ${parseInt(clipDuration)} seconds`);
    } else if (clipDuration === "0") {
        // Explicitly disable the feature - play any clip regardless of duration
        console.log('clipDuration=0 detected. Duration filter Explicitly DISABLED.');
    } else {
        // Leave clipDuration empty/false when not set or invalid - this disables filtering
        console.log('No valid clipDuration parameter. Filter will NOT be applied.');
    }

    if (channelName === '') {
        alert('channel is not set in the URL');
    }

    if (!dateRange || dateRange === "0") {
        dateRange = ""; //default
    } else {
        // Get client current date
        let todayDate = new Date();

        // subtract dateRange from todayDate
        let startDate = new Date(new Date().setDate(todayDate.getDate() - parseInt(dateRange)));

        // format dates
        startDate = startDate.toISOString().slice(0, 10);
        todayDate = todayDate.toISOString().slice(0, 10);

        // set the daterange url parameter for the api endpoint
        dateRange = "&start_date=" + startDate + "T00:00:00Z&end_date=" + todayDate + "T00:00:00Z";
    }

    let replay = false; // set variable. default value

    let watch = false; // set variable. default value

    let clip_url = '';

    let clip_poster = '';

    // Load theme css file if theme is set
    if (parseInt(themeOption) > 0) {
        $('head').append('<link rel="stylesheet" type="text/css" href="assets/css/theme' + themeOption + '.css">');
    }

    // Get game details function
    async function game_title(game_id) {
        if (sessionStorage.getItem('game_' + game_id)) {
            return JSON.parse(sessionStorage.getItem('game_' + game_id));
        }
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);
            const response = await fetch(apiServer + "/getgame.php?id=" + game_id, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            let data = await response.json();
            if (data.data && data.data.length > 0) {
                try {
                    sessionStorage.setItem('game_' + game_id, JSON.stringify(data));
                } catch (e) {
                    console.error(e);
                }
            }
            return data;
        } catch (error) {
            console.error(error);
            // Failover logic: attempt to switch to a healthy API server for future requests
            if (error.name === 'TypeError' || error.name === 'AbortError' || error.message === 'Network response was not ok') {
                apiServer = await setRandomServer();
            }
            return null;
        }
    }

    // Twitch API get user info for !so command
    async function getInfo(SOChannel) {
        let storageKey = SOChannel + "-info";
        if (sessionStorage.getItem(storageKey)) {
            return JSON.parse(sessionStorage.getItem(storageKey));
        } else {
            let urlU = apiServer + "/getuserinfo.php?channel=" + SOChannel;
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 3000);
                const response = await fetch(urlU, { signal: controller.signal });
                clearTimeout(timeoutId);

                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                const data = await response.json();
                sessionStorage.setItem(storageKey, JSON.stringify(data));
                return data;
            } catch (error) {
                console.error(error);
                // Failover logic: attempt to switch to a healthy API server for future requests
                if (error.name === 'TypeError' || error.name === 'AbortError' || error.message === 'Network response was not ok') {
                    apiServer = await setRandomServer();
                }
                return null;
            }
        }
    }

    // Twitch API get last game played from a user
    async function getStatus(SOChannel) {
        let storageKey = SOChannel + "-status";
        if (sessionStorage.getItem(storageKey)) {
            return JSON.parse(sessionStorage.getItem(storageKey));
        } else {
            let urlG = apiServer + "/getuserstatus.php?channel=" + SOChannel + "";
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 3000);
                const response = await fetch(urlG, { signal: controller.signal });
                clearTimeout(timeoutId);

                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }
                const data = await response.json();
                sessionStorage.setItem(storageKey, JSON.stringify(data));
                return data;
            } catch (error) {
                console.error(error);
                // Failover logic: attempt to switch to a healthy API server for future requests
                if (error.name === 'TypeError' || error.name === 'AbortError' || error.message === 'Network response was not ok') {
                    apiServer = await setRandomServer();
                }
                return null;
            }
        }
    }

    // Twitch API get clips for !so command
    async function getClips(SOChannel) {
        let urlC;
        if (sessionStorage.getItem(SOChannel)) {
            let data = JSON.parse(sessionStorage.getItem(SOChannel));
            if (data.data && data.data.length > 0) {
                const randomIndex = Math.floor(Math.random() * data.data.length);
                [data.data[0], data.data[randomIndex]] = [data.data[randomIndex], data.data[0]];
            }
            return data;
        } else {
            if (pendingFetches[SOChannel]) return pendingFetches[SOChannel];

            const fetchPromise = (async () => {
                let attempts = 0;
                const maxAttempts = 3;
                let data = { data: [] };

                while (attempts < maxAttempts) {
                    if (preferFeatured !== "false") {
                        urlC = apiServer + "/getuserclips.php?channel=" + SOChannel + "&prefer_featured=true&limit=" + limit + "&shuffle=true&quality=" + quality + "&cache=" + cache + dateRange;
                    } else {
                        urlC = apiServer + "/getuserclips.php?channel=" + SOChannel + "&prefer_featured=false&limit=" + limit + "&shuffle=true&quality=" + quality + "&cache=" + cache + dateRange;
                    }
                    
                    try {
                        const controller = new AbortController();
                        const timeoutId = setTimeout(() => controller.abort(), 3000);
                        let response = await fetch(urlC, { signal: controller.signal });
                        clearTimeout(timeoutId);

                        if (!response.ok) {
                            throw new Error('Network response was not ok');
                        }
                        data = await response.json();
                        // If dateRange or preferFeatured is set but no clips are found. Try to pull any clip.
                        if (data.data && data.data.length === 0 && (dateRange > "" || preferFeatured !== "false")) {
                            console.log('No clips found matching dateRange or preferFeatured filter. PULL ANY Clip found from: ' + SOChannel);
                            const fallbackController = new AbortController();
                            const fallbackTimeoutId = setTimeout(() => fallbackController.abort(), 3000);
                            const responseFallback = await fetch(apiServer + "/getuserclips.php?channel=" + SOChannel + "&limit=" + limit + "&shuffle=true&cache=" + cache, { signal: fallbackController.signal });
                            clearTimeout(fallbackTimeoutId);
                            if (responseFallback.ok) {
                                data = await responseFallback.json();
                            }
                        }
                        try {
                            sessionStorage.setItem(SOChannel, JSON.stringify(data));
                        } catch (e) {
                            if (e.name === 'QuotaExceededError') {
                                sessionStorage.clear();
                                console.log('Cleared sessionStorage due to QuotaExceededError');
                            }
                            console.error("sessionStorage error:", e);
                        }
                        return data;
                    } catch (error) {
                        attempts++;
                        console.warn(`Attempt ${attempts} failed for ${SOChannel} on server ${apiServer}:`, error);
                        
                        // Failover logic: if network error, timeout, or restricted access (403), switch API server
                        if (error.name === 'TypeError' || error.name === 'AbortError' || error.message === 'Network response was not ok') {
                            console.log('API server error detected. Attempting to find a new healthy API server...');
                            apiServer = await setRandomServer();
                        }

                        if (!apiServer || attempts >= maxAttempts) {
                            break;
                        }
                        // Small delay before retrying with new server
                        await new Promise(resolve => setTimeout(resolve, 500));
                    }
                }

                // If all retries failed or no servers available, return empty data and cache it
                try {
                    sessionStorage.setItem(SOChannel, JSON.stringify(data));
                } catch (e) {
                    console.error("sessionStorage error:", e);
                }
                return data;
            })();

            pendingFetches[SOChannel] = fetchPromise;
            try {
                return await fetchPromise;
            } finally {
                delete pendingFetches[SOChannel];
            }
        }
    }

    // Twitch API get clip for !watchclip command
    async function getClipUrl(id) {
        let urlV = apiServer + "/getuserclips.php?id=" + id + "&quality=" + quality;
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);
            const response = await fetch(urlV, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            return await response.json();
        } catch (error) {
            console.error(error);
            // Rotate server on failure to help future requests
            if (error.name === 'TypeError' || error.name === 'AbortError' || error.message === 'Network response was not ok') {
                apiServer = await setRandomServer();
            }
            return null;
        }
    }

    // Returns the urls as an array from a chat message(string)
    function detectURLs(chatmsg) {
        let urlRegex = /(((https?:\/\/)|(www\.))[^\s]+)/g;
        return chatmsg.match(urlRegex)
    }

    // Validate Twitch auth token
    async function validateAccessToken(accessToken) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        try {
            const response = await fetch('https://id.twitch.tv/oauth2/validate', {
                headers: {
                    Authorization: 'OAuth ' + accessToken
                },
                signal: controller.signal
            });

            if (response.status === 401) {
                return false;
            }

            if (!response.ok) {
                throw new Error(`Twitch token validation failed with status ${response.status}`);
            }

            return true;
        } catch (error) {
            console.warn('Unable to validate Twitch access token. Attempting chat connection anyway.', error);
            return null;
        } finally {
            clearTimeout(timeoutId);
        }
    }

    // If Auth token is set, then connect to chat using oauth, else connect anonymously.
    if (channelName > '' && ref > '') {
        let accessToken;
        try {
            accessToken = atob(ref);
        } catch (error) {
            console.error('Unable to decode Twitch access token:', error);
            $("<div class='msg-error'>Twitch Access Token is invalid. Please reconnect your Twitch account.</div>").prependTo('body');
        }

        client = new tmi.Client({
            options: {
                debug: true,
                skipUpdatingEmotesets: true
            },
            connection: {
                reconnect: true,
                maxReconnectAttempts: 3
            },
            identity: {
                username: channelName,
                password: 'oauth:' + (accessToken || '')
            },
            channels: [channelName]
        });

        if (accessToken) {
            validateAccessToken(accessToken).then((isValid) => {
                if (isValid === false) {
                    $("<div class='msg-error'>Twitch Access Token is invalid or expired. Please reconnect your Twitch account.</div>").prependTo('body');
                    return;
                }

                client.connect().catch((err) => {
                    console.error(err);
                    $("<div class='msg-error'>Login authentication failed. Twitch Access Token may have expired. Please generate a new one.</div>").prependTo('body');
                });
            });
        }
    } else if (channelName > '') {
        client = new tmi.Client({
            options: {
                debug: true,
                skipUpdatingEmotesets: true
            },
            connection: {
                reconnect: true,
                maxReconnectAttempts: 3
            },
            channels: [channelName]
        });

        client.connect().catch((err) => {
            console.error(err);
        });
    }

    client.on("maxreconnect", () => {
        $("<div class='msg-error'>Failed to connect to Twitch Chat. Please refresh to try again. Twitch Access Token may have also expired.</div>").prependTo('body');
    });

    // triggers on message
    client.on('chat', (channel, user, message, self) => {
        if (self) return false;

        // If message contains a clip url
        if (message.includes('https://clips.twitch.tv/') || message.includes('/clip/')) {
            // Remove trailing spaces from message
            message = message.trim();
            // get the url from the chat message
            let chatClipUrl = detectURLs(message);
            console.log('clip_url: ' + chatClipUrl);
            // parse url into an array
            let urlArr = chatClipUrl[0].split('/');
            // extract the clip id/slug from the url
            if (message.includes('https://clips.twitch.tv/')) {
                clip_Id = urlArr[3];
            } else {
                clip_Id = urlArr[5];
            }
            // remove everything in the url after the '?'
            clip_Id = clip_Id.split('?')[0];
            console.log('clip_Id: ' + clip_Id);
            // get the clip_url from the api
            getClipUrl(clip_Id).then(function (info) {
                if (info && info.data && info.data[0] && info.data[0].clip_url) {
                    // save the clip url to sessionStorage
                    sessionStorage.setItem('twitchSOWatchClip', info.data[0].clip_url);
                    let thumbnailUrl = info.data[0].thumbnail_url;
                    if (videoSize > '') {
                        thumbnailUrl = thumbnailUrl.replace("1280x720", videoSize);
                    }
                    // save the clip poster image to sessionStorage
                    sessionStorage.setItem('twitchSOWatchPoster', thumbnailUrl);
                }
            });
        }

        if (user['message-type'] === 'chat' && message.startsWith('!')) {
            const isStreamer = user.username === channelName;
            const isMod = user.mod;
            const isVip = (user.badges && user.badges.vip !== undefined);
            const isPrivileged = isStreamer || isMod || isVip;

            // Hard-coded commands to control the clips - Mods, VIPs and Streamer only
            if (isPrivileged && (message === "!sostop" || message === "!stopso" || message === "!stopclip" || message === "!clipstop" || message === "!clipreload")) {

                // Reloads browser source
                window.location.reload();

                // Replay previous shout-out clip
            } else if (isPrivileged && (message === "!clipreplay" || message === "!replayclip" || message === "!soreplay" || message === "!replayso")) {

                watch = false;
                replay = true;

                if (sessionStorage.getItem('twitchSOChannel') && sessionStorage.getItem('twitchSOClipUrl')) {
                    doShoutOut(sessionStorage.getItem('twitchSOChannel'), true, false);
                }

                // Watch a clip from chat
            } else if (isPrivileged && message === "!watchclip") {

                console.log("Watching a clip from chat");

                watch = true;
                replay = false;

                if (sessionStorage.getItem('twitchSOWatchClip')) {
                    doShoutOut(channelName, false, true);
                }

            } else {

                watch = false;
                replay = false;

            }

            // If message starts with custom command + space. !so teklynk
            if (message.startsWith('!' + command + ' ')) {

                getChannel = message.substr(command.length + 1);
                getChannel = getChannel.replace('@', '');
                getChannel = getChannel.trim();
                getChannel = getChannel.toLowerCase();

                console.log(getChannel);

                // Create an array of channel names
                cmdArray = message.split('@'); //Split channel names using the @ symbol
                cmdArray = cmdArray.slice(1);
                cmdArray = cmdArray.filter(String);

            } else {
                return false; // Exit and Do nothing else
            }

            // Permission check for shoutout command
            let canExecute = false;
            if (isStreamer) {
                canExecute = true;
            } else if (modsOnly === 'false' && vipsOnly === 'false') {
                canExecute = true;
            } else if ((modsOnly === 'true' && isMod) || (vipsOnly === 'true' && isVip)) {
                canExecute = true;
            }

            if (canExecute) {
                console.log(getChannel);
                doShoutOut(getChannel);
            }
        }
    });

    function processShoutOutQueue() {
        if (shoutOutQueue.length === 0) {
            isShoutOutPlaying = false;
            return;
        }

        isShoutOutPlaying = true;
        const { getChannel, replayClip, watchClip } = shoutOutQueue.shift();
        executeShoutOut(getChannel, replayClip, watchClip);
    }

    function doShoutOut(getChannel, replayClip = false, watchClip = false) {
        shoutOutQueue.push({ getChannel, replayClip, watchClip });
        console.log(`Added ${getChannel} to queue. Queue size: ${shoutOutQueue.length}`);
        if (!isShoutOutPlaying) {
            processShoutOutQueue();
        }
    }

    function cleanupAndNext() {
        // Remove existing elements
        if (document.getElementById("clip")) {
            document.getElementById("clip").remove();
        }
        if (document.getElementById("profile")) {
            document.getElementById("profile").remove();
        }
        if (document.getElementById("profile-badge")) {
            document.getElementById("profile-badge").remove();
        }
        if (document.getElementById("text-container")) {
            document.getElementById("text-container").remove();
        }
        if (document.getElementById("details-container")) {
            document.getElementById("details-container").remove();
        }
        if (document.getElementById("progress-bar-container")) {
            document.getElementById("progress-bar-container").remove();
        }

        isShoutOutPlaying = false;
        console.log('Shoutout finished. Processing next in queue.');
        // Add a small delay before processing the next item to allow for CSS transitions to finish
        setTimeout(processShoutOutQueue, 500);
    }

    async function executeShoutOut(getChannel, replayClip = false, watchClip = false) {
        if (watchClip === true || replayClip === true) { // If chat command = !replayclip
            if (replayClip === true) {
                clip_url = sessionStorage.getItem('twitchSOClipUrl');
                clip_poster = sessionStorage.getItem('twitchSOClipPoster');
                console.log('Replaying: ' + clip_url); // If chat command = !watchclip
            } else if (watchClip === true) {
                clip_url = sessionStorage.getItem('twitchSOWatchClip');
                clip_poster = sessionStorage.getItem('twitchSOWatchPoster');
                console.log('Watching: ' + clip_url);
            }

            if (!clip_url) {
                console.log('No clip URL found to watch or replay.');
                cleanupAndNext();
                return;
            }

            titleText = '';
            $("<video id='clip' class='video fade' width='100%' height='100%' autoplay poster='" + clip_poster + "'><source src='" + clip_url + "' type='video/mp4'></video>").appendTo("#container");
            const videoElement = document.getElementById("clip");

            let timer = 0;
            const startTimer = setInterval(function () {
                timer++;
                if (timer >= parseInt(timeOut)) { // Use >= to be safe
                    clearInterval(startTimer);
                    cleanupAndNext();
                }
            }, 1000);

            // Remove video element after it has finished playing
            videoElement.onended = function (e) {
                clearInterval(startTimer);
                cleanupAndNext();
            };

            return;
        }

        const userInfo = await getInfo(getChannel);
        let statusInfo = null;
        
        if (showMsg === 'true') {
            statusInfo = await getStatus(getChannel);
        }
        
        // If user exists
        if (userInfo && userInfo.data && userInfo.data.length > 0) {

                // Fetch and show profile image badge
                if (profileBadge !== 'false') {
                    $("<img id='profile-badge' class='hide' src='" + userInfo.data[0].profile_image_url + "'>").appendTo("#container");
                }

                if (showMsg === 'true') {
                    // If user has streamed anything then say message
                    if (statusInfo && statusInfo.data && statusInfo.data.length > 0 && statusInfo.data[0]['game_name']) {
                        if (customMsg) {
                            let processedMsg = customMsg.replace(/{channel}/g, statusInfo.data[0]['broadcaster_name']);
                            processedMsg = processedMsg.replace(/{game}/g, statusInfo.data[0]['game_name']);
                            processedMsg = processedMsg.replace(/{title}/g, statusInfo.data[0]['title']);
                            processedMsg = processedMsg.replace(/{url}/g, "https://twitch.tv/" + statusInfo.data[0]['broadcaster_login']);
                            // Say custom message in chat
                            client.say(channelName, decodeURIComponent(processedMsg));
                        } else {
                            // Say default message in chat
                            client.say(channelName, "Go check out " + statusInfo.data[0]['broadcaster_name'] + "! They were playing: " + statusInfo.data[0]['game_name'] + " - " + statusInfo.data[0]['title'] + " - https://twitch.tv/" + statusInfo.data[0]['broadcaster_login']);
                        }
                        // Say generic message in chat
                    } else {
                        client.say(channelName, "Go check out " + userInfo.data[0]['display_name'] + "! https://twitch.tv/" + userInfo.data[0]['login']);
                    }
                }

                // Show Clip
                if (showClip === 'true') {

                    const clipInfo = await getClips(getChannel);

                        indexClip = 0;
                        let errorCount = 0;

                        // Create a working copy of clips to filter (will be used if filter is applied)
                        let filteredClips = [...clipInfo.data];

                        console.log(`Applying duration filter...`);

                        // Only apply filtering when clipDuration is explicitly set AND > 0
                        if (clipDuration && !isNaN(parseInt(clipDuration)) && parseInt(clipDuration) > 0) {
                            let maxDurationSeconds = parseInt(clipDuration);
                            
                            filteredClips = filteredClips.filter((clip) => {
                                // Only filter clips that have duration info and meet the criteria
                                if (clip.duration !== undefined && typeof clip.duration === 'number') {
                                    return clip.duration <= maxDurationSeconds;
                                }
                                return false;
                            });

                            console.log(`After filtering: ${filteredClips.length} clips found under ${maxDurationSeconds}s`);
                            
                            // If no clips match duration, use all clips as fallback (any random clip)
                            if (filteredClips.length === 0) {
                                console.log('No clips matching duration filter. Using any clip as fallback.');
                                filteredClips = [...clipInfo.data];
                            }
                        } else {
                            // No filter applied - use all original clips regardless of duration
                            console.log('No duration filter applied (clipDuration not set or = 0). Using any clip.');
                            filteredClips = [...clipInfo.data];
                        }

                        // Select a random clip from the list
                        const finalClipsList = filteredClips;
                        
                        if (finalClipsList.length > 0) {
                            // Shuffle and pick random clip from the available clips
                            const shuffledClips = [...finalClipsList];
                            for (let i = shuffledClips.length - 1; i > 0; i--) {
                                const j = Math.floor(Math.random() * (i + 1));
                                [shuffledClips[i], shuffledClips[j]] = [shuffledClips[j], shuffledClips[i]];
                            }
                            selectedClipIndex = 0; // Will use shuffled array directly below
                        } else {
                            console.log('No valid clips found for ' + getChannel);
                            cleanupAndNext();
                            return;
                        }

                        const playClip = async function () {

                            // Use selected clip from filtered list
                            let currentClipsList = finalClipsList.length > 0 ? finalClipsList : clipInfo.data;
                            
                            if (currentClipsList[indexClip] && currentClipsList[indexClip].clip_url) {

                                console.log('Clips exist!');

                                console.log(currentClipsList[indexClip]);

                                console.log('Clip URL: ' + currentClipsList[indexClip].clip_url);

                                const clip_url = currentClipsList[indexClip].clip_url;
                                let clip_poster = currentClipsList[indexClip].thumbnail_url;

                                if (videoSize > '') {
                                    clip_poster = clip_poster.replace("1280x720", videoSize);
                                }

                                // Text on top of clip
                                if (showText === 'true') {
                                    if (customTitle) {
                                        let processedTitle = customTitle;
                                        if (processedTitle.includes("{channel}")) {
                                            processedTitle = processedTitle.replace(/{channel}/g, currentClipsList[indexClip].broadcaster_name);
                                        }
                                        if (processedTitle.includes("{url}")) {
                                            processedTitle = processedTitle.replace(/{url}/g, "twitch.tv/" + currentClipsList[indexClip].broadcaster_name.toLowerCase());
                                        }
                                        titleText = "<div id='text-container' class='hide'><span class='title-text'>" + decodeURIComponent(processedTitle) + "</span></div>"
                                    } else {
                                        titleText = "<div id='text-container' class='hide'><span class='title-text'>Go check out " + currentClipsList[indexClip].broadcaster_name + "</span></div>"
                                    }

                                } else {
                                    titleText = '';
                                }

                                $(titleText).appendTo("#container");
                                if (showText === 'true' && parseInt(themeOption, 10) !== 3) {
                                    const textContainer = document.getElementById("text-container");
                                    if (positionText === 'bottom') {
                                        if (themeOption === '1') {
                                            textContainer.style.setProperty('top', '49vw', 'important');
                                        } else {
                                            textContainer.style.setProperty('top', '42vw', 'important');
                                            textContainer.style.setProperty('left', '0', 'important');
                                        }
                                    } else if (positionText === 'middle') {
                                        textContainer.style.setProperty('top', '22vw', 'important');
                                        textContainer.style.setProperty('left', '0', 'important');
                                    }
                                }

                                setTimeout(() => {
                                    $("#text-container").removeClass("hide");
                                    $("#details-container").removeClass("hide");
                                    $("#profile-badge").removeClass("hide");
                                }, 500);

                                $("<video id='clip' class='video' width='100%' height='100%' autoplay poster='" + clip_poster + "'><source src='" + clip_url + "' type='video/mp4'></video>").appendTo("#container");
                                const videoElement = document.getElementById("clip");

                                if (videoSize > '') {
                                    let dimensions = videoSize.split('x');
                                    $(videoElement).css({
                                        "width": dimensions[0] + "px",
                                        "height": dimensions[1] + "px",
                                        "object-fit": "fill"
                                    });
                                }

                                // Create progress bar
                                let progressBarContainer = document.createElement('div');
                                progressBarContainer.id = 'progress-bar-container';
                                $(progressBarContainer).appendTo('#container');
                                $(progressBarContainer).css("display", "none");

                                if (videoSize > '') {
                                    let dimensions = videoSize.split('x');
                                    $(progressBarContainer).css({
                                        "width": dimensions[0] + "px"
                                    });
                                }

                                let progressBar = document.createElement('div');
                                progressBar.id = 'progress-bar';
                                $(progressBar).appendTo(progressBarContainer);

                                // Update progress bar
                                function animateProgressBar() {
                                    // Reset progress bar when called
                                    $(progressBar).css("width", "0%");
                                    $(progressBarContainer).css("display", "none");

                                    if (videoElement.duration && progressBarOption !== 'false') {
                                        $(progressBarContainer).css("display", "block");
                                        let percentage = (videoElement.currentTime / videoElement.duration) * 100;
                                        progressBar.style.width = percentage + '%';
                                        // immediately set the progress bar width back to 0%
                                        if (percentage >= 100) {
                                            $(progressBar).css("width", "0%");
                                            $(progressBarContainer).css("display", "none");
                                        }
                                    }
                                    requestAnimationFrame(animateProgressBar);
                                }
                                requestAnimationFrame(animateProgressBar);

                                if (showDetails === 'true') {
                                    if (detailsText) {
                                        let processedDetails = detailsText;

                                        if (processedDetails.includes("{title}")) {
                                            if (currentClipsList[indexClip].title) {
                                                processedDetails = processedDetails.replace(/{title}/g, currentClipsList[indexClip].title);
                                            } else {
                                                processedDetails = processedDetails.replace(/{title}/g, "?");
                                            }
                                        }

                                        if (processedDetails.includes("{game}")) {
                                            if (currentClipsList[indexClip].game_id) {
                                                const game = await game_title(currentClipsList[indexClip].game_id);
                                                if (game && game.data && game.data[0]) {
                                                    processedDetails = processedDetails.replace(/{game}/g, game.data[0]['name']);
                                                } else {
                                                    processedDetails = processedDetails.replace(/{game}/g, "?");
                                                }
                                            } else {
                                                processedDetails = processedDetails.replace(/{game}/g, "?");
                                            }
                                        }

                                        if (processedDetails.includes("{created_at}")) { processedDetails = processedDetails.replace(/{created_at}/g, moment(currentClipsList[indexClip].created_at).format("MMMM D, YYYY")); }
                                        if (processedDetails.includes("{creator_name}")) { processedDetails = processedDetails.replace(/{creator_name}/g, currentClipsList[indexClip].creator_name); }
                                        if (processedDetails.includes("{channel}")) { processedDetails = processedDetails.replace(/{channel}/g, currentClipsList[indexClip].broadcaster_name); }
                                        if (processedDetails.includes("{url}")) { processedDetails = processedDetails.replace(/{url}/g, "twitch.tv/" + currentClipsList[indexClip].broadcaster_name.toLowerCase()); }

                                        let dText = "";
                                        const separateLines = processedDetails.split(/\r?\n|\r|\n/g);
                                        separateLines.forEach(lineBreaks);

                                        function lineBreaks(item, index) {
                                            dText += "<div class='details-text item-" + index + "'>" + item + "</div>";
                                        }

                                        $("<div id='details-container'>" + dText + "</div>").appendTo('#container');
                                        if (parseInt(themeOption, 10) !== 3) {
                                            const detailsContainer = document.getElementById("details-container");
                                            if (detailsTextPosition === 'top-right' || detailsTextPosition === 'bottom-right') {
                                                detailsContainer.style.setProperty('--slide-offset', '2000px');
                                            }

                                            if (detailsTextPosition === 'top-left') {
                                                detailsContainer.style.setProperty('top', '2vw', 'important');
                                                detailsContainer.style.setProperty('left', '0vw', 'important');
                                                detailsContainer.style.setProperty('right', 'auto', 'important');
                                            } else if (detailsTextPosition === 'top-right') {
                                                detailsContainer.style.setProperty('top', '2vw', 'important');
                                                detailsContainer.style.setProperty('left', 'auto', 'important');
                                                detailsContainer.style.setProperty(
                                                    'right',
                                                    parseInt(themeOption, 10) === 0 || parseInt(themeOption, 10) === 2 ? '0vw' : '1vw',
                                                    'important'
                                                );
                                            } else if (detailsTextPosition === 'bottom-right') {
                                                detailsContainer.style.setProperty('top', 'auto', 'important');
                                                detailsContainer.style.setProperty('bottom', '5vw', 'important');
                                                detailsContainer.style.setProperty('left', 'auto', 'important');
                                                detailsContainer.style.setProperty(
                                                    'right',
                                                    parseInt(themeOption, 10) === 0 || parseInt(themeOption, 10) === 2 ? '0vw' : '1vw',
                                                    'important'
                                                );
                                            }
                                        }

                                    } else {
                                        clipDetailsText = "<div id='details-container' class='hide'><span class='details-text'>Go check out " + currentClipsList[indexClip].broadcaster_name + "</span></div>"
                                    }

                                } else {
                                    clipDetailsText = '';
                                }

                                let timer = 0;
                                let startTimer;

                                startTimer = setInterval(function () {
                                    timer++;
                                    console.log(timer);

                                    if (timer >= parseInt(timeOut)) {
                                        clearInterval(startTimer);
                                        cleanupAndNext();
                                    }

                                }, 1000);

                                videoElement.onended = function (e) {
                                    clearInterval(startTimer);
                                    cleanupAndNext();
                                };

                                if (watch === false) {
                                    sessionStorage.setItem('twitchSOClipUrl', clip_url);
                                    sessionStorage.setItem('twitchSOClipPoster', clip_poster);
                                    sessionStorage.setItem('twitchSOChannel', getChannel);
                                }

                            } else {

                                console.log('no clips found!');

                                // Show profile image if no clips exist
                                if (showImage === 'true' && indexClip === 0) {

                                    const userInfo = await getInfo(getChannel);
                                    if (userInfo && userInfo.data && userInfo.data.length > 0) {
                                        let userImage = userInfo.data[0]['profile_image_url'];

                                        if (showText === 'true') {
                                            titleText = "<div id='text-container'><span class='title-text'>Go check out " + userInfo.data[0]['display_name'] + "</span></div>"
                                        } else {
                                            titleText = '';
                                        }

                                        $(titleText + "<img id='profile' class='fade img-fluid' src='" + userImage + "'>").appendTo("#container");

                                        let timer = 0;
                                        let startTimer = setInterval(function () {
                                            timer++;
                                            console.log(timer);

                                            if (timer >= 5) {
                                                clearInterval(startTimer);
                                                cleanupAndNext();
                                            }

                                        }, 1000);
                                    } else {
                                        cleanupAndNext();
                                    }

                                } else {
                                    cleanupAndNext();
                                }
                            }
                        }

                        playClip();
                } else if (showImage === 'true') {
                    // Fallback to image if clips are disabled
                    const userInfo = await getInfo(getChannel);
                        let userImage = userInfo.data[0]['profile_image_url'];

                        if (showText === 'true') {
                            titleText = "<div id='text-container'><span class='title-text'>Go check out " + userInfo.data[0]['display_name'] + "</span></div>"
                        } else {
                            titleText = '';
                        }

                        $(titleText + "<img id='profile' class='fade img-fluid' src='" + userImage + "'>").appendTo("#container");

                        let timer = 0;
                        let startTimer = setInterval(function () {
                            timer++;
                            console.log(timer);

                            if (timer >= 5) {
                                clearInterval(startTimer);
                                cleanupAndNext();
                            }

                        }, 1000);
                } else {
                    cleanupAndNext();
                }

            } else {
                // If user/channel does not exist
                console.log(getChannel + ': Does not exist!');
                cleanupAndNext();
                return false;
            }
    }


    // Automatically shout-out channel on raid
    if (raided === "true") {
        client.on("raided", (channel, username, viewers) => {
            // Checks if raid viewer count - default is 3
            if (viewers >= parseInt(raidCount)) {
                // Delay before doing the shout-out to allow for other raid alerts to fire off
                setTimeout(function () {
                    console.log(username + ': is raiding!');
                    console.log(delay + ' second: delay');
                    doShoutOut(username);
                }, parseInt(delay) * 1000);
            }
        });
    }

});