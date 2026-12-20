// A module designed to be EXTENDED via module augmentation (see CH 07).
// Plugins add their own entries to `PluginConfigs` from other files.

export interface PluginConfigs {
  logger: { level: "debug" | "info" | "error" };
}

const registry = new Map<string, unknown>();

export function configure<K extends keyof PluginConfigs>(name: K, config: PluginConfigs[K]): void {
  registry.set(name, config);
}

export function getConfig<K extends keyof PluginConfigs>(name: K): PluginConfigs[K] | undefined {
  return registry.get(name) as PluginConfigs[K] | undefined;
}
