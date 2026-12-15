import fs from 'node:fs'
const token = process.env.GITHUB_TOKEN
if (!token) { console.log('No GITHUB_TOKEN. Keeping last render.'); process.exit(0) }
const {user} = JSON.parse(fs.readFileSync('profile/config.json'))
const query = `query($user:String!, $after:String) {
  user(login:$user) {
    contributionsCollection {
      totalCommitContributions totalIssueContributions totalPullRequestContributions
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
    repositories(first:50,after:$after,privacy:PUBLIC,ownerAffiliations:[OWNER]) {
      pageInfo { hasNextPage endCursor }
      nodes { name isFork stargazerCount languages(first:100,orderBy:{field:SIZE,direction:DESC}) {
        edges { size node { name } }
      } }
    }
  }
}`
let after=null, stats, repos=[]
do {
  const response = await fetch('https://api.github.com/graphql',{method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({query,variables:{user,after}})})
  if(!response.ok) throw Error('GitHub HTTP '+response.status)
  const {data,errors}=await response.json()
  if(errors) throw Error(errors.map(e=>e.message).join(', '))
  stats=data.user.contributionsCollection
  const page=data.user.repositories
  repos.push(...page.nodes)
  after=page.pageInfo.hasNextPage?page.pageInfo.endCursor:null
} while(after)
const languages={}
for(const repo of repos.filter(r=>!r.isFork)) for(const {node,size} of repo.languages.edges)
  languages[node.name]=(languages[node.name]||0)+size
const days=stats.contributionCalendar.weeks.flatMap(w=>w.contributionDays.map(d=>[d.date,d.contributionCount]))
if(days.length<360 || !repos.length || !Object.keys(languages).length) throw Error('Incomplete profile data')
const counts=[stats.totalCommitContributions,stats.totalPullRequestContributions,stats.totalIssueContributions,repos.reduce((n,r)=>n+r.stargazerCount,0),repos.length]
fs.mkdirSync('profile/data',{recursive:true})
fs.writeFileSync('profile/data/github.json',JSON.stringify({counts,languages,days}))
console.log(counts, languages,days.at(-1))
