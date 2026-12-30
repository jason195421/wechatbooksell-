import { route, health, options } from '../_backend.js';
export const onRequest = route(health);
export const onRequestOptions = route(options);
