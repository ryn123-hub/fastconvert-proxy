const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.send('Fast Convert Proxy Server is Active and Running!');
});

// Rute khusus untuk API ZakzzNokos (/s1/countries, /s2/services, dll.)
app.all('/:server(s1|s2|s3|s4|s5|s6)/:endpoint(*)', async (req, res) => {
    try {
        const { server, endpoint } = req.params;
        const query = req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : '';
        const targetUrl = `https://zakzznokos.com/api/${server}/${endpoint}${query}`;

        const response = await fetch(targetUrl, {
            method: req.method,
            headers: {
                "Authorization": req.headers['authorization'] || '',
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            ...(['POST', 'PUT'].includes(req.method) ? { body: JSON.stringify(req.body) } : {})
        });

        const data = await response.json().catch(() => ({}));
        res.status(response.status).json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// (Letakkan rute proxy lama Anda untuk OK Connect di bawah baris ini jika masih digunakan)

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Proxy berjalan di port ${PORT}`));

