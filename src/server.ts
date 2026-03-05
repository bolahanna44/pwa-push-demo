import path from 'path';
import fs from 'fs';
import express from 'express';
import webpush, { PushSubscription } from 'web-push';

const app = express();
const PORT = Number(process.env.PORT) || 4173;
const ROOT_DIR = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const SUBSCRIPTIONS_FILE = path.join(DATA_DIR, 'subscriptions.json');
const VAPID_FILE = path.join(ROOT_DIR, 'config', 'vapid.json');

if (!fs.existsSync(VAPID_FILE)) {
  throw new Error('Missing config/vapid.json. Generate VAPID keys before starting the server.');
}

const vapidKeys = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf-8'));

webpush.setVapidDetails('mailto:example@example.com', vapidKeys.publicKey, vapidKeys.privateKey);

app.use(express.json());
app.use(express.static(PUBLIC_DIR));

const loadSubscriptions = (): PushSubscription[] => {
  if (!fs.existsSync(SUBSCRIPTIONS_FILE)) {
    fs.mkdirSync(path.dirname(SUBSCRIPTIONS_FILE), { recursive: true });
    fs.writeFileSync(SUBSCRIPTIONS_FILE, '[]');
    return [];
  }
  const raw = fs.readFileSync(SUBSCRIPTIONS_FILE, 'utf-8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to parse subscriptions file; resetting.', err);
    fs.writeFileSync(SUBSCRIPTIONS_FILE, '[]');
    return [];
  }
};

const saveSubscriptions = (subscriptions: PushSubscription[]) => {
  fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify(subscriptions, null, 2));
};

app.get('/api/config', (_req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

app.post('/api/subscribe', (req, res) => {
  const subscription = req.body as PushSubscription;
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: 'Invalid subscription payload' });
  }

  const subscriptions = loadSubscriptions();
  const exists = subscriptions.some((entry) => entry.endpoint === subscription.endpoint);
  if (!exists) {
    subscriptions.push(subscription);
    saveSubscriptions(subscriptions);
  }

  res.json({ ok: true });
});

app.post('/api/notify', async (req, res) => {
  const { title, body } = req.body as { title?: string; body?: string };
  const payload = JSON.stringify({
    title: title?.trim() || 'Hello from the PWA demo',
    body: body?.trim() || 'This is a broadcast notification.'
  });

  const subscriptions = loadSubscriptions();
  const results = { delivered: 0, removed: 0 };
  const survivors: PushSubscription[] = [];

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(subscription, payload);
        results.delivered += 1;
        survivors.push(subscription);
      } catch (error: any) {
        const statusCode = error?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          results.removed += 1;
          console.warn('Removing stale subscription', subscription.endpoint);
        } else {
          console.error('Failed to send notification', error);
          survivors.push(subscription);
        }
      }
    })
  );

  saveSubscriptions(survivors);
  res.json({ ok: true, ...results, totalActive: survivors.length });
});

app.use((_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`PWA push demo listening on http://localhost:${PORT}`);
});
