import { route, uploadImage, options } from '../_backend.js';
export const onRequestPost = route(uploadImage);
export const onRequestOptions = route(options);
