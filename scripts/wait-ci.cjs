const TOKEN = process.env.GITHUB_TOKEN;
const REPO = '4kujo/ai-meal-planner';
const api = async (urlPath) => {
  const res = await fetch(`https://api.github.com${urlPath}`, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'verify' },
  });
  return res.json();
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const wfs = await api(`/repos/${REPO}/actions/workflows`);
  const custom = (wfs.workflows ?? []).find((w) => w.name === 'Deploy to GitHub Pages');
  let run = null;
  for (let i = 0; i < 24; i++) {
    const runs = await api(`/repos/${REPO}/actions/workflows/${custom.id}/runs?per_page=1`);
    run = runs.workflow_runs?.[0];
    if (run?.status === 'completed') break;
    await sleep(15000);
  }
  console.log('статус:', run?.status, '|', run?.conclusion ?? '…');
  if (run?.conclusion === 'failure') {
    const jobs = await api(`/repos/${REPO}/actions/runs/${run.id}/jobs`);
    for (const j of jobs.jobs ?? []) {
      for (const s of j.steps ?? []) {
        if (s.conclusion === 'failure') console.log('упавший шаг:', s.name);
      }
    }
    const job = jobs.jobs?.[0];
    const logsRes = await fetch(`https://api.github.com/repos/${REPO}/actions/jobs/${job.id}/logs`, {
      headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'verify' },
    });
    const text = await logsRes.text();
    const lines = text.split('\n');
    const idx = lines.findIndex((l) => /##\[error\]/i.test(l));
    if (idx >= 0) console.log(lines.slice(idx, idx + 6).join('\n'));
  } else if (run?.conclusion === 'success') {
    console.log('✅ CI: сборка, тесты и публикация успешны');
  }
})();
