import { route, getImage, options } from '../_backend.js';
export const onRequestGet = route(getImage);
export const onRequestOptions = route(options);
