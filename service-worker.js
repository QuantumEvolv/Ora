
const activeTimers = new Map();

self.addEventListener('message', (event) => {
  const { type, payload } = event.data;

  if (type === 'SCHEDULE_REMINDER') {
    const { id, title, deadline } = payload;
    const delay = new Date(deadline).getTime() - Date.now();

    if (delay > 0) {
      // Clear any existing timer for this task first
      if (activeTimers.has(id)) {
        clearTimeout(activeTimers.get(id));
      }
      
      const timerId = setTimeout(() => {
        self.registration.showNotification(title, {
          body: `Deadline reached for your task.`,
          icon: '/vite.svg',
          vibrate: [200, 100, 200, 100, 200, 100, 200],
          tag: id,
          data: { taskId: id },
          actions: [
            { action: 'snooze', title: 'Snooze (5 min)' },
            { action: 'stop', title: 'Dismiss' },
          ],
        });
        activeTimers.delete(id);
      }, delay);

      activeTimers.set(id, timerId);
    }
  } else if (type === 'CANCEL_REMINDER') {
    const { id } = payload;
    if (activeTimers.has(id)) {
      clearTimeout(activeTimers.get(id));
      activeTimers.delete(id);
    }
  }
});

self.addEventListener('notificationclick', (event) => {
  const taskId = event.notification.data.taskId;
  event.notification.close();

  if (event.action === 'snooze') {
    const title = event.notification.title;
    const snoozeTime = Date.now() + 5 * 60 * 1000; // 5 minutes from now

    const timerId = setTimeout(() => {
        self.registration.showNotification(title, {
          body: `Snoozed: Deadline was at ${new Date(snoozeTime - 5 * 60 * 1000).toLocaleTimeString()}`,
          icon: '/vite.svg',
          vibrate: [200, 100, 200],
          tag: taskId,
          data: { taskId: taskId },
          actions: [
            { action: 'snooze', title: 'Snooze (5 min)' },
            { action: 'stop', title: 'Dismiss' },
          ],
        });
        activeTimers.delete(taskId + '_snooze');
      }, 5 * 60 * 1000);
      activeTimers.set(taskId + '_snooze', timerId);

  } else if (event.action === 'stop') {
    // Just closes, which is already done.
  } else {
    // Default action: open the app
    const urlToOpen = new URL('/?taskId=' + taskId, self.location.origin).href;

    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        for (const client of clientList) {
          if (client.url === urlToOpen.split('?')[0] && 'focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(urlToOpen);
        }
      })
    );
  }
});

// Ensures the new service worker takes over immediately
self.addEventListener('install', () => {
    self.skipWaiting();
});
