window.dataLayer = window.dataLayer || [];

export function gtag() {
	if (import.meta.env.DEV) return;
	dataLayer.push(arguments);
}
