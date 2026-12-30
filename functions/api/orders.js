import { route, createOrder, options } from '../_backend.js';
export const onRequestPost = route(createOrder);
export const onRequestOptions = route(options);
