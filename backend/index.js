import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import productsRouter from './routes/products.js';

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api', productsRouter);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distPath = path.join(__dirname, "../frontend/dist");
app.use(express.static(distPath));

app.get("/{*splat}", (req, res) => {
  res.sendFile(path.resolve(distPath, "index.html"), (err) => {
    if (err) {
      res.status(404).send('Frontend static assets are not built yet. Please run "npm run build" first.');
    }
  });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server listening on :${PORT}`));
