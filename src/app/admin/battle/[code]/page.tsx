import BattleConsole from './battle-console';

export const dynamic = 'force-dynamic';

export default function BattleRoom({ params }: { params: { code: string } }) {
  const code = String(params.code ?? '').toUpperCase();
  return <BattleConsole code={code} />;
}
