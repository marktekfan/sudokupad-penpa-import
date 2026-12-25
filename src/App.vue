<script setup lang="ts">
import TheAppBar from '@/components/TheAppBar.vue';
import TheConverter from './components/TheConverter.vue';
import TheAppCredits from './components/TheAppCredits.vue';
import { useToast } from 'primevue/usetoast';
import { useUniqueToast } from '@/composables/useUniqueToast';

const toast = useUniqueToast(useToast());
</script>

<!-- ====================================================================== -->

<template>
	<TheAppBar />
	<Toast position="top-right" :pt="{ container: { class: 'shadow-6 border-left-3' } }" @close="toast.onClose" />
	<section class="mx-3 mt-2.5">
		<TheConverter />
		<TheAppCredits />
	</section>
</template>

<!-- ====================================================================== -->
