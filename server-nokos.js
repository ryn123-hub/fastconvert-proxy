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
        res.end("Fast Convert Proxy Server (App Premium & Nokos) is Active and Running!");
        return;
    }

    // 3b. Proxy gambar agar thumbnail dari zakzznokos.com dapat dimuat lewat Render
    if (pathname === "/proxy-image") {
        const imgUrlParam = urlObj.searchParams.get("url") || "";
        let parsedImgUrl = null;
        try {
            parsedImgUrl = new URL(imgUrlParam);
        } catch (_) {
            res.writeHead(400, { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ success: false, message: "Parameter url gambar tidak valid." }));
            return;
        }

        if (!["http:", "https:"].includes(parsedImgUrl.protocol) || parsedImgUrl.hostname !== "zakzznokos.com") {
            res.writeHead(403, { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ success: false, message: "Host gambar tidak diizinkan." }));
            return;
        }

        try {
            const imgRes = await fetch(parsedImgUrl.toString(), {
                method: "GET",
                headers: {
                    ...(req.headers["authorization"] ? { "Authorization": req.headers["authorization"] } : {}),
                    "Accept": "image/*,*/*;q=0.8",
                    "User-Agent": "FastConvert-Proxy/1.0"
                }
            });

            if (!imgRes.ok) {
                res.writeHead(imgRes.status, { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" });
                res.end(JSON.stringify({ success: false, message: "Gagal mengambil gambar dari upstream." }));
                return;
            }

            const contentType = imgRes.headers.get("content-type") || "image/png";
            const imgBuffer = Buffer.from(await imgRes.arrayBuffer());

            res.writeHead(200, {
                ...corsHeaders,
                "Content-Type": contentType,
                "Cache-Control": "public, max-age=3600"
            });
            res.end(imgBuffer);
        } catch (imgErr) {
            console.error("Proxy Image Error:", imgErr);
            res.writeHead(502, { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ success: false, message: "Gagal memuat gambar lewat proxy." }));
        }
        return;
    }

    // 4. Tangkap pola rute /s1/... sampai /s6/... DAN /api/app/... (atau /app/... / /digital/...)
    const serverMatch = pathname.match(/^\/(s[1-6])\/(.+)$/);
    const appApiMatch = pathname.match(/^(?:\/api)?\/(app|digital)\/(.+)$/);

    if (!serverMatch && !appApiMatch) {
        res.writeHead(404, { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ success: false, message: "Endpoint tidak valid. Gunakan format /s1/countries atau /api/app/products" }));
        return;
    }

    const targetUrl = serverMatch
        ? `https://zakzznokos.com/api/${serverMatch[1]}/${serverMatch[2]}${urlObj.search}`
        : `https://zakzznokos.com/api/${appApiMatch[1]}/${appApiMatch[2]}${urlObj.search}`;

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
    console.log(`Nokos Proxy server running on port ${PORT}`);
});
