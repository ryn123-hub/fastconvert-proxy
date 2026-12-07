const http = require('http');

const server = http.createServer(async (req, res) => {
    const corsHeaders = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept",
        "Access-Control-Max-Age": "86400"
    };

    if (req.method === "OPTIONS") {
        res.writeHead(204, corsHeaders);
        res.end();
        return;
    }

    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    const pathname = urlObj.pathname;

    if (pathname === "/" || pathname === "") {
        res.writeHead(200, { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8" });
        res.end("Fast Convert Proxy Server (App Premium & Nokos) is Active and Running!");
        return;
    }

    let targetUrl = "";

    // Rute App Premium (/api/app/..., /app/..., /app-premium/..., /digital/...)
    if (
        pathname.startsWith("/api/app") ||
        pathname.startsWith("/app") ||
        pathname.startsWith("/digital")
    ) {
        const cleanPath = pathname.startsWith("/api") ? pathname : `/api${pathname}`;
        targetUrl = `https://zakzznokos.com${cleanPath}${urlObj.search}`;
    } else {
        // Rute Nokos OTP (/s1/... sampai /s6/...)
        const serverMatch = pathname.match(/^\/(s[1-6])\/(.+)$/);
        if (!serverMatch) {
            res.writeHead(404, { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ success: false, message: "Endpoint tidak valid." }));
            return;
        }
        const serverCode = serverMatch[1];
        const endpoint = serverMatch[2];
        targetUrl = `https://zakzznokos.com/api/${serverCode}/${endpoint}${urlObj.search}`;
    }

    let bodyData = null;
    if (["POST", "PUT"].includes(req.method)) {
        const chunks = [];
        for await (const chunk of req) {
            chunks.push(chunk);
        }
        if (chunks.length > 0) {
            bodyData = Buffer.concat(chunks);
        }
    }

    try {
        const apiResponse = await fetch(targetUrl, {
            method: req.method,
            headers: {
                "Authorization": req.headers["authorization"] || "",
                "Accept": "application/json",
                ...(bodyData ? { "Content-Type": "application/json" } : {}),
                "User-Agent": "FastConvert-Proxy/1.0"
            },
            ...(bodyData ? { body: bodyData } : {})
        });

        const responseText = await apiResponse.text();

        res.writeHead(apiResponse.status, {
            ...corsHeaders,
            "Content-Type": "application/json; charset=utf-8"
        });
        res.end(responseText);
    } catch (error) {
        res.writeHead(502, {
            ...corsHeaders,
            "Content-Type": "application/json; charset=utf-8"
        });
        res.end(JSON.stringify({
            success: false,
            message: "Gagal menghubungi server pusat: " + error.message
        }));
    }
});

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => {
    console.log(`Fast Convert Proxy server running on port ${PORT}`);
});