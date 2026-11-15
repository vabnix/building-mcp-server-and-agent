// Seeds dummy profiles through the REST API (so normal validation applies).
// Idempotent: profiles whose email already exists (409) are skipped.
// Usage: npm run seed            (API at http://localhost:4000)
//        API_URL=http://host:port npm run seed
//        npm run seed -- --clean  (first deletes every profile with an @example.com email)

const API = `${(process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "")}/api/profiles`;

type Seed = [first: string, last: string, jobTitle: string, location: string, bio: string, phone?: string];

const SEEDS: Seed[] = [
  ["Ada", "Lovelace", "Principal Engineer", "London, UK", "Writes algorithms before the hardware exists.", "+44 20 7946 0101"],
  ["Alan", "Turing", "Research Scientist", "Manchester, UK", "Interested in computability and machine intelligence."],
  ["Grace", "Hopper", "Engineering Director", "Arlington, VA", "Compiler pioneer; keeps a nanosecond of wire on her desk.", "+1 703 555 0142"],
  ["Linus", "Park", "Staff Engineer", "Seattle, WA", "Kernel hacker turned platform lead.", "+1 206 555 0188"],
  ["Margaret", "Hamilton", "VP Engineering", "Boston, MA", "Leads software reliability for flight systems."],
  ["Katherine", "Johnson", "Data Scientist", "Hampton, VA", "Trajectory analysis and orbital mechanics."],
  ["Priya", "Sharma", "Product Manager", "Bengaluru, India", "Owns the payments roadmap.", "+91 80 5550 1234"],
  ["Rahul", "Verma", "Cloud Architect", "Hyderabad, India", "Designs multi-region Kubernetes platforms."],
  ["Ananya", "Iyer", "Frontend Engineer", "Pune, India", "React, accessibility and design systems."],
  ["Wei", "Zhang", "Machine Learning Engineer", "Shanghai, China", "Builds recommendation models at scale."],
  ["Mei", "Lin", "UX Designer", "Taipei, Taiwan", "User research and interaction design."],
  ["Hiroshi", "Tanaka", "Site Reliability Engineer", "Tokyo, Japan", "On-call veteran; loves good runbooks.", "+81 3 5550 0199"],
  ["Yuki", "Sato", "QA Engineer", "Osaka, Japan", "Test automation and release quality."],
  ["Min-jun", "Kim", "Backend Engineer", "Seoul, South Korea", "Go, gRPC and event-driven systems."],
  ["Lars", "Andersen", "DevOps Engineer", "Copenhagen, Denmark", "Terraform everything."],
  ["Ingrid", "Nilsson", "Engineering Manager", "Stockholm, Sweden", "Grows teams that ship calmly."],
  ["Sofia", "Rossi", "Data Engineer", "Milan, Italy", "Streaming pipelines with Kafka and Flink."],
  ["Luca", "Bianchi", "Security Engineer", "Rome, Italy", "Threat modelling and appsec reviews."],
  ["Camille", "Dubois", "Product Designer", "Paris, France", "Design systems and prototyping."],
  ["Hugo", "Martin", "Solutions Architect", "Lyon, France", "Helps customers migrate to the cloud."],
  ["Lena", "Schmidt", "Backend Engineer", "Berlin, Germany", "Rust and distributed databases.", "+49 30 5550 4411"],
  ["Felix", "Weber", "Director of Cloud Operations", "Munich, Germany", "Runs a 24x7 operations organisation."],
  ["Carmen", "Garcia", "Technical Writer", "Madrid, Spain", "Turns APIs into readable docs."],
  ["Diego", "Fernandez", "Mobile Engineer", "Barcelona, Spain", "Swift and Kotlin; offline-first apps."],
  ["Ana", "Souza", "Data Analyst", "Sao Paulo, Brazil", "Dashboards and experimentation."],
  ["Mateo", "Lopez", "Full Stack Engineer", "Buenos Aires, Argentina", "Next.js and Node.js."],
  ["Olivia", "Brown", "Engineering Manager", "Toronto, Canada", "Platform and developer experience teams."],
  ["Noah", "Wilson", "Cloud Engineer", "Vancouver, Canada", "AWS networking and cost optimisation."],
  ["Emma", "Johnson", "Product Manager", "New York, NY", "B2B SaaS onboarding flows.", "+1 212 555 0123"],
  ["Liam", "Smith", "Frontend Engineer", "Austin, TX", "Performance-obsessed React developer."],
  ["Ava", "Davis", "Data Scientist", "San Francisco, CA", "Forecasting and causal inference."],
  ["Ethan", "Miller", "Site Reliability Engineer", "Denver, CO", "Observability and incident response."],
  ["Sophia", "Moore", "Director of Product", "Westlake, TX", "Leads the platform product line."],
  ["James", "Taylor", "Cloud Architect", "Westlake, OH", "Hybrid cloud and identity."],
  ["Isabella", "Anderson", "Recruiter", "Chicago, IL", "Hires engineers who like hard problems."],
  ["Kwame", "Mensah", "Backend Engineer", "Accra, Ghana", "Payments APIs and fintech integrations."],
  ["Amara", "Okafor", "Machine Learning Engineer", "Lagos, Nigeria", "NLP for African languages."],
  ["Fatima", "Hassan", "Security Engineer", "Dubai, UAE", "Cloud security posture and IAM."],
  ["Omar", "Khalil", "DevOps Engineer", "Cairo, Egypt", "CI/CD pipelines and GitOps."],
  ["Chloe", "Nguyen", "UX Researcher", "Sydney, Australia", "Mixed-methods research for fintech."],
  ["Jack", "Williams", "Staff Engineer", "Melbourne, Australia", "Developer tooling and build systems."],
  ["Aroha", "Ngata", "Engineering Manager", "Auckland, New Zealand", "Leads the mobile platform team."],
];

const emailFor = (first: string, last: string) =>
  `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, "") + "@example.com";

async function clean() {
  let removed = 0;
  for (;;) {
    const res = await fetch(`${API}?search=@example.com&limit=100`);
    const { items } = (await res.json()) as { items: { id: string; email: string }[] };
    const dummy = items.filter((p) => p.email.endsWith("@example.com"));
    if (dummy.length === 0) break;
    for (const p of dummy) {
      await fetch(`${API}/${p.id}`, { method: "DELETE" });
      removed++;
    }
  }
  console.log(`Removed ${removed} @example.com profiles`);
}

async function seed() {
  let created = 0;
  let skipped = 0;
  for (const [firstName, lastName, jobTitle, location, bio, phone] of SEEDS) {
    const body = {
      firstName,
      lastName,
      email: emailFor(firstName, lastName),
      jobTitle,
      location,
      bio,
      phone: phone ?? null,
      avatarUrl: `https://i.pravatar.cc/150?u=${encodeURIComponent(emailFor(firstName, lastName))}`,
    };
    const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.status === 201) created++;
    else if (res.status === 409) skipped++;
    else throw new Error(`Failed to create ${body.email}: ${res.status} ${await res.text()}`);
  }
  console.log(`Seeded ${created} profiles (${skipped} already existed) via ${API}`);
}

try {
  if (process.argv.includes("--clean")) await clean();
  await seed();
} catch (e) {
  console.error(e instanceof TypeError ? `Cannot reach the API at ${API}. Is it running?` : e);
  process.exit(1);
}
