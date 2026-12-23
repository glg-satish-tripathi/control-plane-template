import { getAgentDir, ModelRuntime, ProjectTrustStore, SettingsManager } from '@earendil-works/pi-coding-agent';

export async function openPiModel(plane, saved) {
  const agentDir = getAgentDir();
  const decision = new ProjectTrustStore(agentDir).get(plane);
  const settings = SettingsManager.create(plane, agentDir, { projectTrusted: decision === true });
  // Earlier versions recorded only the model ID and always used OpenAI.
  const selection = typeof saved === 'string' ? { provider: 'openai', modelId: saved } : saved ?? {
    provider: settings.getDefaultProvider(),
    modelId: settings.getDefaultModel(),
  };
  if (!selection.provider || !selection.modelId)
    throw Error('Select a default model in Pi with /model and start the run again.');

  const models = await ModelRuntime.create();
  try {
    if (!models.getModel(selection.provider, selection.modelId))
      throw Error(`Pi's model catalog does not contain ${selection.provider}/${selection.modelId}.`);
    if (!models.hasConfiguredAuth(selection.provider))
      throw Error(`Configure ${selection.provider} in Pi (use /login for a subscription), then try again.`);
    return { models, selection };
  } catch (error) {
    await models.settleCredentialWrites();
    throw error;
  }
}
