import { route, payNotify, options } from '../../_backend.js';
export const onRequestPost = route(payNotify);
export const onRequestOptions = route(options);
