const http = require('http');

const server = http.createServer(async (req, res) => {
    // 1. Header CORS lengkap agar browser tidak memblokir request
    const corsHeaders = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept",
        "Access-Control-Max-Age": "86400"
    };

    // 2. Tangani Preflight Request (OPTIONS) dari browser
    if (req.method === "OPTIONS") {
        res.writeHead(204, corsHeaders);
        res.end();
        return;
    }

    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    const pathname = urlObj.pathname;

    // 3. Cek kesehatan server jika diakses langsung lewat browser
    if (pathname === "/" || pathname === "") {
        res.writeHead(200, { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8" });
        res.end("Fast Convert Proxy Server is Active and Running!");
        return;
    }

    let targetUrl = "";

    // 4. Cek apakah ini rute App Premium (/api/app/... atau /app/...)
    if (pathname.startsWith("/api/app") || pathname.startsWith("/app")) {
        const cleanPath = pathname.startsWith("/api") ? pathname : `/api${pathname}`;
        targetUrl = `https://zakzznokos.com${cleanPath}${urlObj.search}`;
    } else {
        // Tangkap pola rute /s1/... sampai /s6/...
        const serverMatch = pathname.match(/^\/(s[1-6])\/(.+)$/);
        if (!serverMatch) {
            res.writeHead(404, { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ success: false, message: "Endpoint tidak valid. Gunakan format /s1/countries atau /api/app" }));
            return;
        }
        const serverCode = serverMatch[1]; // s1, s2, dst.
        const endpoint = serverMatch[2];   // countries, services, products, dll.
        targetUrl = `https://zakzznokos.com/api/${serverCode}/${endpoint}${urlObj.search}`;
    }

    // Ambil body JSON jika metode POST atau PUT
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
        console.error("Proxy Error:", error);
        res.writeHead(502, {
            ...corsHeaders,
            "Content-Type": "application/json; charset=utf-8"
        });
        res.end(JSON.stringify({
            success: false,
            message: "Gagal menghubungi server Zakzz Nokos: " + error.message
        }));
    }
});

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => {
    console.log(`Fast Convert Proxy server running on port ${PORT}`);
});
