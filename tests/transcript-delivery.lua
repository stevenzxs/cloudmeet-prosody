-- Run with Lua 5.4 from the repository root.
local plugin = assert(arg[1], 'plugin path required')
local hooks, requests, logs, timer_callback, options, queue

local function reset(config)
    hooks, requests, logs = {}, {}, {}
    timer_callback = nil
    options = config
    queue = nil
    package.loaded['transcript_delivery_queue'] = nil
    package.preload['transcript_delivery_queue'] = function()
        return { new = function(opts)
            queue = opts
            local pending
            return {
                enqueue = function(_, item) pending = item; return true end,
                stats = function() return { depth = 1, overflow = 0 } end,
                drain_one = function()
                    if pending then opts.http_request(pending, function() end) end
                end,
                clear_room = function() return 0 end,
            }
        end }
    end
    package.preload['net.http'] = function()
        return { request = function(url, request, callback)
            requests[#requests + 1] = { url = url, request = request, callback = callback }
        end }
    end
    package.preload['cjson.safe'] = function()
        return { encode = function(value) return value end }
    end
    package.preload['util.timer'] = function()
        return { add_task = function(_, callback) timer_callback = callback end }
    end
    _G.module = {
        get_option_string = function(_, name) return options[name] end,
        get_option_number = function(_, name, default) return options[name] or default end,
        hook = function(_, name, callback) hooks[name] = callback end,
        log = function(_, level, message, ...) logs[#logs + 1] = { level, message, ... } end,
        require = function(_, name) return require(name) end,
    }
end

local function test(name, fn)
    local ok, err = pcall(fn)
    if not ok then io.stderr:write('FAIL ' .. name .. ': ' .. tostring(err) .. '\n'); os.exit(1) end
    print('PASS ' .. name)
end

test('enabled adapter maps transcript event and sends to configured HTTPS API with service token', function()
    reset({ transcript_delivery_endpoint = 'https://cloudmeet-api:9000/mapi/internal/transcripts/v1',
        transcript_delivery_service_token = 'test-token', transcript_delivery_queue_capacity = 8 })
    assert(loadfile(plugin))()
    assert(type(hooks['jitsi-transcript-received']) == 'function')
    hooks['jitsi-transcript-received']({
        room = { jid = '123456789@muc.meet.jitsi' },
        transcription = { session_id = 'instance-1', message_id = 'segment-1',
            timestamp = '2026-12-09T00:00:00Z', participant = { id = 'speaker-1', name = 'Administrator' },
            transcript = { { text = 'hello transcript' } } },
    })
    assert(type(timer_callback) == 'function')
    timer_callback()
    assert(#requests == 1)
    local sent = requests[1]
    assert(sent.url == 'https://cloudmeet-api:9000/mapi/internal/transcripts/v1')
    assert(sent.request.method == 'POST')
    assert(sent.request.headers['Content-Type'] == 'application/json')
    assert(sent.request.headers['X-CloudMeet-Service-Token'] == 'test-token')
    local payload = sent.request.body
    assert(payload.roomName == '123456789')
    assert(payload.meetingInstanceId == 'instance-1')
    assert(payload.segmentId == 'segment-1')
    assert(payload.timestamp == '2026-12-09T00:00:00Z')
    assert(payload.text == 'hello transcript')
    assert(payload.speakerId == 'speaker-1')
    assert(payload.speakerName == 'Administrator')
end)

test('missing configuration fails closed without registering hooks or exposing secrets', function()
    local secret = 'must-not-be-logged'
    reset({ transcript_delivery_endpoint = 'http://insecure.invalid', transcript_delivery_service_token = secret })
    assert(loadfile(plugin))()
    assert(hooks['jitsi-transcript-received'] == nil)
    assert(#requests == 0)
    for _, entry in ipairs(logs) do
        local line = table.concat(entry, ' ')
        assert(not line:find(secret, 1, true))
        assert(not line:find('hello transcript', 1, true))
    end
end)

print('OK 2 transcript delivery adapter tests')
