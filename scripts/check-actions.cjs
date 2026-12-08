const TOKEN = process.env.GITHUB_TOKEN;
const api = async (urlPath) => {
  const res = await fetch(`https://api.github.com${urlPath}`, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'verify' },
  });
  return res.json();
};

(async () => {
  const wfs = await api('/repos/4kujo/ai-meal-planner/actions/workflows');
  console.log('workflows:', wfs.total_count);
  for (const w of wfs.workflows ?? []) {
    console.log(' *', w.name, '|', w.path, '|', w.state);
    const runs = await api(`/actions/workflows/${w.id}/runs?per_page=2`);
    for (const r of runs.workflow_runs ?? []) {
      console.log('    run:', r.status, '|', r.conclusion ?? '…', '|', r.head_branch, '|', r.created_at);
    }
  }
})();
