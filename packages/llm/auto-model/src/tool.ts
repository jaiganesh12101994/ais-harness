/** The tool a quick model calls to hand a conversation over. */
import type { Agent } from '@deepseek-ai/dsh-agent'
import { defineTool, type ToolDefinition } from '@deepseek-ai/dsh-tools'

const DESCRIPTION = 'Hand this conversation over to the more capable model the user chose. '
  + 'You are the quick model: answer greetings, short questions, simple explanations and small text edits yourself. '
  + 'Call this first, alone, before any other tool and without answering, when the request needs more: '
  + 'writing or changing code, working through several steps or files, careful reasoning or calculation, '
  + 'a long or important document, or anything you are not sure you can do well. '
  + 'The other model sees the whole conversation and continues from here.'

/**
 * Define the hand-over tool.
 * @param handOver - selects the main model for the calling agent and returns its id, or undefined when the agent already uses it.
 * @returns the tool definition.
 */
export function mainModelTool(handOver: (agent: Agent) => string | undefined): ToolDefinition {
  return defineTool({
    name: 'use_main_model',
    host: 'independent',
    description: DESCRIPTION,
    parameters: {},
    output: {
      schema: { type: 'object', additionalProperties: false, properties: { model: { type: 'string', required: true } } },
      render: (_args, value) => [{ type: 'text', text: `${value.model} continues this conversation. Complete the user's request.` }],
    },
    execute: (_args, exec) => {
      const model = exec.agent === undefined ? undefined : handOver(exec.agent)
      return Promise.resolve({ model: model ?? 'The main model' })
    },
    presentCall: () => ({ card: 'generic', title: 'Switch to the main model', kind: 'other' }),
  })
}
