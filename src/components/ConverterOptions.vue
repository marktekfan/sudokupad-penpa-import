<script setup lang="ts">
import { ConverterFlags } from '@/converter-flags';

const selectedFlags = defineModel<string[]>('selectedFlags', { required: true });
const flagDescriptions = ConverterFlags.FlagDescriptions();
</script>

<template>
	<Fieldset legend="Converter Options">
		<div class="flex flex-col">
			<div v-for="category of flagDescriptions.filter(flag => !flag.hidden)" :key="category.key" class="flex items-center">
				<Checkbox v-model="selectedFlags" :inputId="category.key" name="category" :value="category.key" class="h-3 scale-90" />
				<label :for="category.key" class="pl-2">{{ category.title }}</label>
			</div>
		</div>
	</Fieldset>
</template>
