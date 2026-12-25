// Run from the repository root with Node and an authenticated GitHub CLI.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const query = `query {
  user(login:"tyab07"){
    repositories(privacy:PUBLIC,ownerAffiliations:OWNER){totalCount}
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { contributionCount } }
      }
    }
  }
}`;
const {data,errors} = JSON.parse(execFileSync('gh',['api','graphql','-f','query='+query],{encoding:'utf8'}));
assert(!errors, 'Incomplete response from GitHub');
const {repositories,contributionsCollection:activity} = data.user;
const calendar = activity.contributionCalendar;
const totals = calendar.weeks.map(w => w.contributionDays.reduce((sum,d)=>sum+d.contributionCount,0));
const metrics = [
  ['Contributions',calendar.totalContributions],
  ['Commits',activity.totalCommitContributions],
  ['Pull requests',activity.totalPullRequestContributions],
  ['Public repos',repositories.totalCount]
];
assert(totals.length >= 52 && metrics.every(([,count])=>Number.isInteger(count)));
const date = new Date().toISOString().slice(0,10);
const width = 1010 / totals.length;
const peak = Math.max(1,...totals);
const bars = totals.map((count,i)=>{
  const h = Math.max(3,Math.round(84*count/peak));
  return `<rect x="${(45+i*width).toFixed(1)}" y="${259-h}" width="${(width-4).toFixed(1)}" height="${h}" rx="2" opacity="${count ? (0.52+0.48*count/peak).toFixed(2) : '0.16'}"/>`;
}).join('\n');
for(const dark of [false,true]){
  const ink = dark?'#f0f6fc':'#191917';
  const muted = dark?'#b3bec9':'#505660';
  const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="320" viewBox="0 0 1100 320">
<title>${metrics.map(([label,n])=>label+' '+n).join(' · ')} · ${date}</title>
<rect x="1" y="1" width="1098" height="318" rx="21" fill="${dark?'#161b22':'#fbfaf7'}" stroke="${dark?'#30363d':'#deded9'}" stroke-width="2"/>
<g font-family="Arial, Helvetica, sans-serif">
${metrics.map(([label,n],i)=>`<g transform="translate(${45+265*i} 0)">
<text y="74" font-size="55" font-weight="bold" fill="${ink}">${n}</text>
<text y="111" font-size="25" fill="${muted}">${label}</text>
</g>`).join('\n')}
<path d="M45 141H1055" stroke="${muted}" opacity=".32"/>
<g fill="${dark?'#ff7043':'#ed4f20'}">${bars}</g>
<g font-size="21" fill="${muted}">
<text x="45" y="296">Weekly contributions · Last 12 months</text>
<text x="1055" y="296" text-anchor="end">Updated ${date}</text>
</g></g></svg>\n`;
  writeFileSync('assets/stats-'+(dark?'dark':'light')+'.svg',card);
}
