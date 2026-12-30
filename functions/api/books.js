import { route, listBooks, createBook, options } from '../_backend.js';
export const onRequestGet = route(listBooks);
export const onRequestPost = route(createBook);
export const onRequestOptions = route(options);
