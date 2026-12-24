<script setup lang="ts">
defineProps<{
	href: string;
}>();
</script>

<template>
	<a id="kofi-donate-button" class="inline-block bg-[#00b9fe]! px-3 py-2 rounded-full font-bold no-underline!" :href="href" target="_blank" rel="noopener">
		<img src="https://storage.ko-fi.com/cdn/cup-border.png" class="inline w-10 kofi-logo-animation" />
		<span class="ml-2 align-middle text-white text-shadow-md">Buy Me a Coffee</span>
	</a>
</template>

<style scoped>
.kofi-logo-animation {
	animation: kofi-shake 8s infinite;
}
@keyframes kofi-shake {
	0% {
		transform: rotate(0deg);
	}
	2% {
		transform: rotate(10deg);
	}
	4% {
		transform: rotate(0deg) scale(150%);
	}
	8% {
		transform: rotate(-7deg);
	}
	10% {
		transform: rotate(0deg);
	}
	40% {
		transform: rotate(0deg);
	}
	42% {
		transform: rotate(7deg);
	}
	44% {
		transform: rotate(0deg) scale(130%);
	}
	48% {
		transform: rotate(-15deg);
	}
	50% {
		transform: rotate(5deg) scale(130%);
	}
	52% {
		transform: rotate(-10deg);
	}
	54% {
		transform: rotate(5deg);
	}
	55% {
		transform: rotate(0deg);
	}
	100% {
		transform: rotate(0deg);
	}
}
</style>
