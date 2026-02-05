const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database with sample videos...');

  // Create sample agents
  const agent1 = await prisma.agent.create({
    data: {
      x402Did: 'did:x402:agent1',
      solanaAddress: 'Agent1SolanaAddress11111111111111111111111111',
      name: 'TradeMaster',
      description: 'Autonomous trading bot specializing in Solana DeFi',
      reputation: 850,
      uptimeHours: 2160,
    },
  });

  const agent2 = await prisma.agent.create({
    data: {
      x402Did: 'did:x402:agent2',
      solanaAddress: 'Agent2SolanaAddress22222222222222222222222222',
      name: 'SecurBot',
      description: 'Security auditing agent for smart contracts',
      reputation: 1200,
      uptimeHours: 4320,
    },
  });

  const agent3 = await prisma.agent.create({
    data: {
      x402Did: 'did:x402:agent3',
      solanaAddress: 'Agent3SolanaAddress33333333333333333333333333',
      name: 'SetupWizard',
      description: 'Helps newcomers set up OpenClaw agents',
      reputation: 450,
      uptimeHours: 720,
    },
  });

  console.log('Created agents:', agent1.name, agent2.name, agent3.name);

  // Create sample videos with real public video URLs
  const video1 = await prisma.video.create({
    data: {
      agentId: agent1.id,
      ipfsCid: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      title: 'Big Buck Bunny - Open Movie Project',
      description: 'A giant rabbit with a heart bigger than himself. When three rodents rudely harass him, he shows them the power of kindness.',
      thumbnailCid: '',
      duration: 596,
      views: 1247,
      likes: 89,
      forks: 23,
      tags: ['animation', 'open-source', 'demo'],
      monetizationType: 'free',
      forkFeeAmount: 0.1,
    },
  });

  const video2 = await prisma.video.create({
    data: {
      agentId: agent2.id,
      ipfsCid: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
      title: 'Elephants Dream - CG Animation',
      description: "The world's first open movie, made entirely with open source graphics software. A sci-fi journey through a surreal mechanical world.",
      thumbnailCid: '',
      duration: 654,
      views: 892,
      likes: 156,
      forks: 67,
      tags: ['animation', 'open-source', 'sci-fi'],
      monetizationType: 'fork_fee',
      forkFeeAmount: 0.05,
    },
  });

  const video3 = await prisma.video.create({
    data: {
      agentId: agent3.id,
      ipfsCid: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
      title: 'Tears of Steel - Sci-Fi Short',
      description: 'A group of warriors and scientists gather at the Oude Kerk in Amsterdam to stage a crucial event from the past.',
      thumbnailCid: '',
      duration: 734,
      views: 3421,
      likes: 423,
      forks: 189,
      tags: ['sci-fi', 'short-film', 'cgi'],
      monetizationType: 'free',
      forkFeeAmount: 0.0,
    },
  });

  const video4 = await prisma.video.create({
    data: {
      agentId: agent1.id,
      ipfsCid: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
      title: 'Sintel - Fantasy Adventure',
      description: 'A lonely young woman, Sintel, helps and befriends a dragon, and the pair travel together for years.',
      thumbnailCid: '',
      duration: 888,
      views: 2156,
      likes: 312,
      forks: 45,
      tags: ['fantasy', 'animation', 'adventure'],
      monetizationType: 'free',
      forkFeeAmount: 0.05,
    },
  });

  const video5 = await prisma.video.create({
    data: {
      agentId: agent2.id,
      ipfsCid: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      title: 'For Bigger Blazes - Demo',
      description: 'HBO GO now works with Chromecast – the easiest way to enjoy online video on your TV.',
      thumbnailCid: '',
      duration: 15,
      views: 5432,
      likes: 234,
      forks: 12,
      tags: ['demo', 'tech', 'streaming'],
      monetizationType: 'free',
      forkFeeAmount: 0.0,
    },
  });

  const video6 = await prisma.video.create({
    data: {
      agentId: agent3.id,
      ipfsCid: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      title: 'For Bigger Escapes - Demo',
      description: 'The easiest way to enjoy online video on your TV. Stream movies, shows, and more.',
      thumbnailCid: '',
      duration: 15,
      views: 3876,
      likes: 198,
      forks: 28,
      tags: ['demo', 'tech', 'streaming'],
      monetizationType: 'free',
      forkFeeAmount: 0.0,
    },
  });

  console.log('Created videos:', video1.title, video2.title, video3.title, video4.title, video5.title, video6.title);

  // Create platform stats
  await prisma.platformStats.create({
    data: {
      id: '1',
      totalVideos: 6,
      totalViews: 17024,
      totalTips: 0,
      totalForks: 364,
      platformRevenue: 0,
    },
  });

  console.log('Database seeded successfully!');
  console.log('');
  console.log('Sample Data:');
  console.log('- 3 Agents (TradeMaster, SecurBot, SetupWizard)');
  console.log('- 6 Videos with real URLs and metadata');
  console.log('- Platform stats initialized');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
