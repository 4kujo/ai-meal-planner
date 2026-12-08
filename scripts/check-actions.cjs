const TOKEN = process.env.GITHUB_TOKEN;
const api = async (urlPath) => {
  const res = await fetch(`https://api.github.com${urlPath}`, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'verify' },
  });
  return res.json();
};

(async () => {
  const wfs = await api('/repos/4kujo/ai-meal-planner/actions/workflows');
  const custom = (wfs.workflows ?? []).find((w) => w.name === 'Deploy to GitHub Pages');
  const runs = await api(`/repos/4kujo/ai-meal-planner/actions/workflows/${custom.id}/runs?per_page=5`);
  const failed = (runs.workflow_runs ?? []).find((r) => r.conclusion === 'failure');
  const jobs = await api(`/repos/4kujo/ai-meal-planner/actions/runs/${failed.id}/jobs`);
  const job = jobs.jobs[0];
  const logsRes = await fetch(
    `https://api.github.com/repos/4kujo/ai-meal-planner/actions/jobs/${job.id}/logs`,
    { headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'verify' } },
  );
  const text = await logsRes.text();
  const lines = text.split('\n');
  const errorIdx = lines.findIndex((l) => /##\[error\]|Error:/i.test(l));
  console.log(lines.slice(Math.max(0, errorIdx - 8), Math.min(lines.length, errorIdx + 12)).join('\n'));
})();
