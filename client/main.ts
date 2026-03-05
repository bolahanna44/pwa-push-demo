const subscribeButton = document.getElementById('subscribe-btn') as HTMLButtonElement | null;
const permissionStatus = document.getElementById('permission-status');
const adminForm = document.getElementById('admin-form') as HTMLFormElement | null;
const adminMessageInput = document.getElementById('admin-message') as HTMLInputElement | null;
const adminStatus = document.getElementById('admin-status');

const urlBase64ToUint8Array = (base64String: string) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

const ensureServiceWorker = async () => {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Service workers are not supported in this browser.');
  }
  return navigator.serviceWorker.register('/service-worker.js');
};

const requestSubscription = async () => {
  const registration = await ensureServiceWorker();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notifications permission denied');
  }

  const response = await fetch('/api/config');
  const { publicKey } = await response.json();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey)
  });

  await fetch('/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription)
  });

  return subscription;
};

const setPermissionStatus = (message: string, state: 'idle' | 'error' | 'success' = 'idle') => {
  if (!permissionStatus) return;
  permissionStatus.textContent = message;
  permissionStatus.className = `status ${state}`;
};

const setAdminStatus = (message: string, state: 'idle' | 'error' | 'success' = 'idle') => {
  if (!adminStatus) return;
  adminStatus.textContent = message;
  adminStatus.className = `status ${state}`;
};

subscribeButton?.addEventListener('click', async () => {
  try {
    setPermissionStatus('Requesting permission…');
    await requestSubscription();
    setPermissionStatus('You are subscribed to push notifications.', 'success');
  } catch (error) {
    console.error(error);
    setPermissionStatus((error as Error).message || 'Failed to subscribe.', 'error');
  }
});

adminForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const body = adminMessageInput?.value?.trim();
  if (!body) {
    setAdminStatus('Enter a message to broadcast.', 'error');
    return;
  }
  try {
    setAdminStatus('Sending notification…');
    const response = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'PWA Broadcast', body })
    });
    if (!response.ok) {
      throw new Error('Failed to send notification.');
    }
    const data = await response.json();
    setAdminStatus(`Delivered to ${data.delivered} subscribers (active: ${data.totalActive}).`, 'success');
    adminMessageInput.value = '';
  } catch (error) {
    console.error(error);
    setAdminStatus((error as Error).message || 'Notification failed.', 'error');
  }
});

window.addEventListener('load', () => {
  if (!('serviceWorker' in navigator)) {
    setPermissionStatus('Service workers are unavailable in this browser.', 'error');
    subscribeButton?.setAttribute('disabled', 'true');
  } else if (!('PushManager' in window)) {
    setPermissionStatus('Push notifications are not supported.', 'error');
    subscribeButton?.setAttribute('disabled', 'true');
  }
});
