import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Box, Text, render, useInput } from 'ink';
import { useEffect, useState, type ReactElement } from 'react';
import { saveChatConfig, setConsentAll, type ChatMode } from '@aer/project-store';
import type { ProviderProbeResult } from '@aer/provider-sdk';
import { BrandHeader, UiContext, useTerminalSize, useUi, type Ui } from '@aer/tui-shared';
import { chatSession } from './chat-commands.ts';
import type { Engine } from './engine.ts';

// PHASE-18 §5.6: assistente de primeiro uso. Não usa IA nenhuma: detecta as IAs, pergunta e grava a config.

const ORDER = ['claude', 'codex', 'kimi', 'opencode', 'google', 'cursor', 'grok', 'muse'];
const HOW_TO_INSTALL: Record<string, string> = {
  claude: 'npm install -g @anthropic-ai/claude-code, depois rode `claude` e faça o login',
  codex: 'npm install -g @openai/codex, depois `codex login`',
  kimi: 'veja o site oficial do Kimi Code CLI e rode `kimi login`',
  opencode: 'veja o site oficial do OpenCode',
  google: 'veja o site oficial do Antigravity CLI (comando `agy`)',
  cursor: 'instale o Cursor CLI pelo site oficial e rode `cursor-agent login`',
  grok: 'instale o Grok Build pelo site oficial da xAI (comando `grok`) e faça o login com SuperGrok ou X Premium+',
  muse: 'instale o Muse Code pelo site oficial da Meta (comando `muse`), rode `muse` e faça o login',
};

/** Comando de teste detectado no projeto (sem shell): npm test, pytest… ou nenhum. */
export function suggestTestCommand(root: string): string[] | undefined {
  try {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { scripts?: Record<string, string> };
    if (pkg.scripts?.test && !/no test specified/.test(pkg.scripts.test)) return ['npm', 'test'];
  } catch {
    // sem package.json legível
  }
  if (['pytest.ini', 'pyproject.toml', 'setup.cfg'].some((f) => existsSync(path.join(root, f)))) return ['pytest'];
  if (existsSync(path.join(root, 'Cargo.toml'))) return ['cargo', 'test'];
  if (existsSync(path.join(root, 'go.mod'))) return ['go', 'test', './...'];
  return undefined;
}

type Step = 'main' | 'consent' | 'mode' | 'limit' | 'test' | 'testInput' | 'save';

function Choice({ title, options, sel }: { title: string; options: string[]; sel: number }): ReactElement {
  const ui = useUi();
  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold>{title}</Text>
      {options.map((o, i) => <Text key={o} inverse={ui.color && i === sel}>{`  ${i === sel ? (ui.unicode ? '›' : '>') : ' '} ${o}`}</Text>)}
    </Box>
  );
}

export function Wizard({ engine, onDone }: { engine: Engine; onDone: () => void }): ReactElement {
  const { columns } = useTerminalSize();
  const ui = useUi();
  const chat = chatSession(engine);
  const [probes, setProbes] = useState<Record<string, ProviderProbeResult> | undefined>(undefined);
  const [step, setStep] = useState<Step>('main');
  const [sel, setSel] = useState(0);
  const [answers, setAnswers] = useState<{ main?: string; mode?: ChatMode; limit?: number; test?: string[] | null }>({});
  const [typed, setTyped] = useState('');
  const suggested = suggestTestCommand(engine.projectRoot);

  useEffect(() => {
    void chat.probeAll(true).then(setProbes);
  }, [chat]);

  const ids = probes ? Object.keys(probes) : [];
  const readyIds = ids.filter((id) => probes![id]!.availability === 'READY').sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  const options: Record<Step, string[]> = {
    main: readyIds,
    consent: ['Sim, sempre neste computador (recomendado)', 'Perguntar a cada sessão'],
    mode: ['manual: pergunta antes de rodar cada plano', 'automático: roda direto, sem perguntar', 'híbrido: roda direto os planos pequenos (até 3 tarefas) e pergunta nos outros'],
    limit: ['1 (padrão, conforme os termos de uso individual)', '2', '3'],
    test: [...(suggested ? [`${suggested.join(' ')} (detectado)`] : []), 'digitar outro comando', 'nenhum por enquanto'],
    testInput: [],
    save: ['este projeto', 'todos os projetos (config global)'],
  };

  useInput((ch, key) => {
    if (!probes) return;
    if (step === 'testInput') {
      // comando sem shell: separado por espaços (sem aspas)
      if (key.return) {
        const argv = typed.trim().split(/\s+/).filter(Boolean);
        setAnswers((a) => ({ ...a, test: argv.length ? argv : null }));
        setStep('save');
        setSel(0);
      } else if (key.backspace || key.delete) setTyped((t) => [...t].slice(0, -1).join(''));
      else if (key.escape) setStep('test');
      else if (ch && !key.ctrl && !key.meta) setTyped((t) => t + ch.replace(/[\u0000-\u001f\u007f]/g, ''));
      return;
    }
    const opts = options[step];
    if (key.upArrow) return setSel((i) => Math.max(0, i - 1));
    if (key.downArrow) return setSel((i) => Math.min(opts.length - 1, i + 1));
    if (!key.return || !opts.length) return;
    const next = (s: Step) => {
      setStep(s);
      setSel(0);
    };
    if (step === 'main') {
      setAnswers((a) => ({ ...a, main: readyIds[sel]! }));
      next('consent');
    } else if (step === 'consent') {
      // autorização única, só na config PESSOAL (um projeto baixado nunca liga isso)
      setConsentAll(sel === 0);
      next('mode');
    } else if (step === 'mode') {
      setAnswers((a) => ({ ...a, mode: sel === 2 ? 'hybrid' : sel === 1 ? 'auto' : 'manual' }));
      next('limit');
    } else if (step === 'limit') {
      setAnswers((a) => ({ ...a, limit: sel + 1 }));
      next('test');
    } else if (step === 'test') {
      const choice = options.test[sel]!;
      if (choice === 'digitar outro comando') return next('testInput');
      setAnswers((a) => ({ ...a, test: suggested && sel === 0 ? suggested : null }));
      next('save');
    } else {
      const target = sel === 1 ? 'global' : 'project';
      const limits = answers.limit && answers.limit > 1 ? Object.fromEntries(readyIds.map((id) => [id, answers.limit!])) : {};
      saveChatConfig(target, engine.projectRoot, { main: answers.main!, mode: answers.mode ?? 'manual', limits, ...(answers.test ? { testCommand: answers.test } : {}) });
      if (answers.test) engine.mutate((s) => s.appendEvent({ eventType: 'ApprovalGranted', payload: { scope: 'chat-test-command', argv: answers.test!, grantedBy: 'user (assistente)', note: 'roda automaticamente nas tarefas do chat, sem shell' } }));
      onDone();
    }
  });

  const titles: Record<Step, string> = {
    main: 'Qual será a principal? (↑↓ e Enter)',
    consent: 'Usar as suas IAs (sua conta e cota) sem perguntar de novo?',
    mode: 'Modo de execução dos planos (escolha uma)? Quando a principal propõe um plano, o ASES…',
    limit: 'Tarefas em paralelo por IA?',
    test: 'Comando de teste do projeto (roda em cada tarefa antes de ela ficar pronta)?',
    testInput: 'Digite o comando de teste (sem shell, ex.: make check) e Enter; Esc volta:',
    save: 'Salvar para:',
  };
  return (
    <Box flexDirection="column" width={columns}>
      <BrandHeader app="ASES CLI" columns={columns} banner={{}} />
      <Text bold>Primeiro uso: vamos escolher a sua IA principal. Nada aqui usa IA nem gasta cota.</Text>
      {!probes ? <Text>{`Procurando as IAs instaladas${ui.unicode ? '…' : '...'}`}</Text> : (
        <>
          <Box flexDirection="column" marginTop={1}>
            <Text>Encontrei:</Text>
            {ids.map((id) => {
              const p = probes[id]!;
              const ok = p.availability === 'READY';
              return <Text key={id} wrap="truncate-end">{`  ${ok ? (ui.unicode ? '✓' : '+') : (ui.unicode ? '✗' : 'x')} ${id.padEnd(12)} ${ok ? `${p.version ?? ''} ${p.simulated ? '(SIMULADA)' : ''}` : `${p.availability}${HOW_TO_INSTALL[id] ? ` → ${HOW_TO_INSTALL[id]}` : ''}`}`}</Text>;
            })}
          </Box>
          {!readyIds.length ? <Text>Nenhuma IA pronta. Instale e faça login numa delas e abra o ases de novo.</Text>
            : step === 'testInput' ? (
              <Box flexDirection="column" marginTop={1}><Text bold>{titles.testInput}</Text><Text>{`  > ${typed}${ui.unicode ? '█' : '_'}`}</Text></Box>
            ) : <Choice title={titles[step]} options={options[step]} sel={sel} />}
          {step === 'main' && ids.some((id) => probes[id]!.availability !== 'READY') ? <Text dimColor={ui.color}>As IAs com {ui.unicode ? '✗' : 'x'} não aparecem na escolha: instale e faça login nelas e rode /config para trocar depois.</Text> : null}
        </>
      )}
    </Box>
  );
}

/** Mostra o assistente antes da TUI principal; volta quando a config estiver gravada. */
export async function runWizard(engine: Engine, ui: Ui): Promise<void> {
  const instance = render(<UiContext.Provider value={ui}><Wizard engine={engine} onDone={() => instance.unmount()} /></UiContext.Provider>, { exitOnCtrlC: true });
  await instance.waitUntilExit();
}
