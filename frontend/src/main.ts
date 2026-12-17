import './privacy';
import '../../prototype/midwood.css';
import '../../prototype/midwood.js';
import { api, fileURL, recordingURL, uploadRecording } from './api';
import { auth } from './auth';

if (api.enabled) {
  Object.assign(window, {boroughAPI: {
    read: api.state, entries: api.entries, journal: api.journal, addNote: api.createEntry, addReply: api.createReply, like: api.like, uploadRecording, createSession: api.createSession,
    activate: auth.activate, login: auth.login, logout: auth.logout, me: auth.me,
    requestAccess: auth.requestAccess, accessRequests: auth.accessRequests, decideRequest: auth.decideRequest, securityEvents: auth.securityEvents, visitSummaries: auth.visitSummaries,
    uploadMaterial: auth.uploadMaterial, fileURL, recordingURL,
    members: auth.members, invite: auth.invite, revoke: auth.revoke,
    moderationItems: auth.moderationItems, moderationActions: auth.moderationActions, removeContent: auth.removeContent,
    restoreContent: auth.restoreContent, editSession: auth.editSession
  }});
  document.body.dataset.connected = 'true';
  window.dispatchEvent(new Event('borough:connected'));
  const refresh = () => window.dispatchEvent(new Event('borough:connected'));
  const route = () => location.hash.slice(1) || location.pathname;
  const onWall = () => ['/board', '/project'].includes(route());
  window.setInterval(() => { if (!document.hidden && onWall()) refresh(); }, 5000);
  // The assembly is a live conversation, so it listens more often than the map and records.
  window.setInterval(() => { if (!document.hidden && /\/assembly(\/|$)/.test(route())) refresh(); }, 10000);
  window.setInterval(() => {
    if (!document.hidden && /\/(map|records)(\/|$)/.test(route())) refresh();
  }, 30000);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && onWall()) refresh(); });
}
