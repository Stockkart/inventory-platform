/**
 * Handle /favicon.ico so it doesn't hit the document handler and cause "No routes matched".
 * Browsers that ask for it directly get the same PNG as the <link rel="icon"> in root.tsx.
 */
export async function loader() {
  return new Response(null, {
    status: 301,
    headers: { Location: '/assets/icons/favicon-32.png' },
  });
}

export default function FaviconRoute() {
  return null;
}
