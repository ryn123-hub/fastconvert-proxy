const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');

const app = express();

// Konfigurasi CORS
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
}));

app.use(express.json());

// Cek kesehatan server
app.get('/', (req, res) => {
    res.send("Fast Convert Nokos Proxy Server is Active and Running!");
});

// Penanganan rute API ZakzzNokos
app.all('/:server(s1|s2|s3|s4|s5|s6)/:endpoint(*)', async (req, res) => {
    try {
        const { server, endpoint } = req.params;
        const query = req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '';
        const targetUrl = `https://zakzznokos.com/api/${server}/${endpoint}${query}`;

        const apiResponse = await fetch(targetUrl, {
            method: req.method,
            headers: {
                "Authorization": req.headers['authorization'] || '',
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            ...(['POST', 'PUT'].includes(req.method) ? { body: JSON.stringify(req.body) } : {})
        });

        const data = await apiResponse.json().catch(() => ({}));
        res.status(apiResponse.status).json(data);
    } catch (err) {
        res.status(500).json({ success: false, message: "Gagal menghubungkan ke server Zakzz: " + err.message });
    }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
    console.log(`Nokos Proxy server running on port ${PORT}`);
});

