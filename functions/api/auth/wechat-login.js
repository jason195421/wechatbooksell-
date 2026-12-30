import { route, login, options } from '../../_backend.js';
export const onRequestPost = route(login);
export const onRequestOptions = route(options);
