const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const TARGET_BASE = "https://zakzznokos.com/api";

app.all('/:server/:endpoint(*)', async (req, res) => {
    try {
        const { server, endpoint } = req.params;
        const targetUrl = `${TARGET_BASE}/${server}/${endpoint}`;
        
        // Ambil query parameters jika ada
        const queryString = req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '';
        const finalUrl = targetUrl + queryString;

        const authHeader = req.headers['authorization'] || '';

        const fetchOptions = {
            method: req.method,
            headers: {
                "Authorization": authHeader,
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            ...(['POST', 'PUT'].includes(req.method) ? { body: JSON.stringify(req.body) } : {})
        };

        const apiResponse = await fetch(finalUrl, fetchOptions);
        const data = await apiResponse.json().catch(() => ({}));
        
        res.status(apiResponse.status).json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Proxy berjalan di port ${PORT}`));
