const http = require('http');
const fetch = require('node-fetch');

const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    const pathname = urlObj.pathname;
    const params = urlObj.searchParams;

    // 1. Tangani request untuk Zakzz Nokos (berdasarkan path /s1/, /s2/, dst.)
    const serverMatch = pathname.match(/^\/(s[1-6])\/(.+)$/);
    if (serverMatch) {
        const serverCode = serverMatch[1]; // s1, s2, s3, dll.
        const endpoint = serverMatch[2];   // countries, services, orders/create, dll.
        const targetUrl = `https://zakzznokos.com/api/${serverCode}/${endpoint}${urlObj.search}`;

        const authHeader = req.headers['authorization'] || '';
        const clientIp = req.headers['x-forwarded-for'] || '13.213.166.188';

        // Ambil body data jika method POST atau PUT
        let bodyData = null;
        if (['POST', 'PUT'].includes(req.method)) {
            const chunks = [];
            for await (const chunk of req) {
                chunks.push(chunk);
            }
            bodyData = Buffer.concat(chunks);
        }

        try {
            const fetchOptions = {
                method: req.method,
                headers: {
                    "Authorization": authHeader,
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                    "X-Forwarded-For": clientIp
                },
                ...(bodyData ? { body: bodyData } : {})
            };

            const apiResponse = await fetch(targetUrl, fetchOptions);
            const responseData = await apiResponse.text();

            res.writeHead(apiResponse.status, {
                "Access-Control-Allow-Origin": "*",
                "Content-Type": "application/json; charset=utf-8"
            });
            res.end(responseData);
        } catch (error) {
            res.writeHead(500, {
                "Access-Control-Allow-Origin": "*",
                "Content-Type": "application/json; charset=utf-8"
            });
            res.end(JSON.stringify({ error: "Gagal menghubungkan ke server Zakzz: " + error.message }));
        }
        return;
    }

    // 2. Logika lama untuk OKE Connect (berdasarkan parameter ?product=)
    const product = params.get('product');
    if (!product) {
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Fast Convert Proxy Server is Active and Running!");
        return;
    }

    const dest = params.get('dest');
    const refID = params.get('refID');
    const memberID = params.get('memberID');
    const pin = params.get('pin');
    const password = params.get('password');

    const clientIp = req.headers['x-forwarded-for'] || '13.213.166.188';
    const targetUrl = `https://h2h.okeconnect.com/trx?product=${product}&dest=${dest}&refID=${refID}&memberID=${memberID}&pin=${pin}&password=${password}`;

    try {
        const response = await fetch(targetUrl, {
            headers: {
                'X-Forwarded-For': clientIp
            }
        });
        const data = await response.text();

        res.writeHead(200, {
            "Access-Control-Allow-Origin": "*",
            "Content-Type": "text/plain; charset=utf-8"
        });
        res.end(data);
    } catch (error) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Gagal menghubungkan ke server pusat: " + error.message);
    }
});

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => {
    console.log(`Proxy server running on port ${PORT}`);
});

