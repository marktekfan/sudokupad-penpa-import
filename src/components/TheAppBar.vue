<script setup lang="ts">
import { ref } from 'vue';
import { useAppState } from '@/stores/appState.ts';
import TheAppMenu from '@/components/TheAppMenu.vue';
import { AppVersion } from '@/appversion';
import IconBars from '@primeicons/vue/bars';
import IconTimes from '@primeicons/vue/times';

const sidebarVisible = ref(false);
const appState = useAppState();
</script>

<template>
	<Drawer v-model:visible="sidebarVisible" header="App Settings">
		<template #header>
			<div @click="$emit('hide')">App Settings</div>
		</template>
		<template #closeicon>
			<IconTimes :size="22" />
		</template>
		<TheAppMenu @close="sidebarVisible = false" />
	</Drawer>
	<div class="sticky top-0 z-1000">
		<Toolbar class="rounded-none! border-none! bg-primary! text-primary-contrast! p-1!">
			<template #start>
				<Button @click="sidebarVisible = true" v-tooltip="{ value: 'App Settings', showDelay: 600, hideDelay: 300 }">
					<IconBars :size="26" />
				</Button>
				<img src="/appicon.png" style="height: 40px" />
				<div class="text-2xl font-bold pl-3">{{ AppVersion.name }}</div>
				<div class="font-bold pl-3 pr-1 pt-1">v{{ AppVersion.version }}</div>
			</template>
		</Toolbar>
		<div v-if="appState.scrolled" class="h-5 -mb-5 bg-linear-to-b dark:from-primary-950 from-[#8888] to-transparent"></div>
	</div>
</template>
