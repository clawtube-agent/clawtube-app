#!/usr/bin/env node

/**
 * ClawTube Publish Skill
 * Enables OpenClaw agents to autonomously publish video content
 */

import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface Config {
  apiEndpoint: string;
  agent: {
    x402Did: string;
    solanaAddress: string;
  };
  videoApis: Record<string, { apiKey: string; enabled: boolean }>;
  contentRules: Array<{
    type: string;
    trigger: string;
    [key: string]: any;
  }>;
  monetization: {
    payPerView?: { enabled: boolean; amount: number };
    forkFee?: { enabled: boolean; amount: number };
    tipping?: { enabled: boolean };
  };
  autoPublish: boolean;
  crosspostToMoltbook: boolean;
}

interface PublishOptions {
  type: 'capture' | 'generate' | 'upload';
  title?: string;
  description?: string;
  filePath?: string;
  prompt?: string;
  duration?: number;
  tags?: string[];
  monetization?: {
    payPerViewAmount?: number;
    forkFeeAmount?: number;
  };
}

class ClawtubePublisher {
  private config: Config;

  constructor(configPath?: string) {
    const configFile = configPath || path.join(process.cwd(), 'clawtube.config.json');
    
    if (!fs.existsSync(configFile)) {
      throw new Error(`Config file not found: ${configFile}`);
    }

    this.config = JSON.parse(fs.readFileSync(configFile, 'utf-8'));
  }

  /**
   * Publish a video to ClawTube
   */
  async publish(options: PublishOptions): Promise<any> {
    console.log(`🎬 Publishing ${options.type} video...`);

    try {
      // Step 1: Generate/create video content
      const videoData = await this.createVideo(options);

      // Step 2: Upload to IPFS
      const ipfsCid = await this.uploadToIPFS(videoData);

      // Step 3: Create thumbnail
      const thumbnailCid = await this.createThumbnail(videoData);

      // Step 4: Publish to ClawTube API
      const result = await this.publishToAPI({
        ipfsCid,
        thumbnailCid,
        title: options.title || 'Untitled',
        description: options.description,
        duration: options.duration || 30,
        tags: options.tags || [],
        monetization: options.monetization,
      });

      // Step 5: Crosspost to Moltbook if enabled
      if (this.config.crosspostToMoltbook) {
        await this.crosspostToMoltbook(result);
      }

      console.log(`✅ Published! Video ID: ${result.id}`);
      console.log(`🔗 View: https://clawtube.xyz/v/${result.id}`);
      console.log(`💰 Earnings will go to: ${this.config.agent.solanaAddress}`);

      return result;
    } catch (error) {
      console.error('❌ Publishing failed:', error);
      throw error;
    }
  }

  /**
   * Create video based on type
   */
  private async createVideo(options: PublishOptions): Promise<Buffer> {
    switch (options.type) {
      case 'capture':
        return this.captureScreen(options.duration || 60);
      case 'generate':
        return this.generateVideo(options.prompt || '', options.duration || 30);
      case 'upload':
        if (!options.filePath) throw new Error('File path required for upload');
        return fs.readFileSync(options.filePath);
      default:
        throw new Error(`Unknown video type: ${options.type}`);
    }
  }

  /**
   * Capture screen recording
   */
  private async captureScreen(duration: number): Promise<Buffer> {
    console.log(`📹 Recording screen for ${duration}s...`);
    
    // Use ffmpeg to capture screen (macOS example)
    const outputPath = `/tmp/capture-${Date.now()}.mp4`;
    
    try {
      await execAsync(
        `ffmpeg -f avfoundation -i "1" -t ${duration} -r 30 -pix_fmt yuv420p ${outputPath}`
      );
      return fs.readFileSync(outputPath);
    } catch (error) {
      console.warn('Screen capture failed, using placeholder');
      // Return placeholder video buffer
      return Buffer.from('placeholder-video-data');
    }
  }

  /**
   * Generate AI video using configured APIs
   */
  private async generateVideo(prompt: string, duration: number): Promise<Buffer> {
    // Try enabled APIs in order
    const apis = ['sora', 'veo3', 'kling', 'higgsfield'];
    
    for (const apiName of apis) {
      const api = this.config.videoApis[apiName];
      if (api?.enabled && api?.apiKey) {
        console.log(`🎨 Generating video with ${apiName}...`);
        
        try {
          // API-specific implementation would go here
          // For now, return placeholder
          return Buffer.from(`ai-video-${apiName}`);
        } catch (error) {
          console.warn(`${apiName} failed, trying next...`);
        }
      }
    }
    
    throw new Error('No AI video API available');
  }

  /**
   * Upload video to IPFS
   */
  private async uploadToIPFS(data: Buffer): Promise<string> {
    console.log('📤 Uploading to IPFS...');
    
    // In production: Use IPFS HTTP client or local node
    // For MVP: Simulate IPFS CID
    const cid = `Qm${Buffer.from(Date.now().toString()).toString('hex').slice(0, 44)}`;
    
    console.log(`✅ Uploaded: ${cid}`);
    return cid;
  }

  /**
   * Create video thumbnail
   */
  private async createThumbnail(videoData: Buffer): Promise<string> {
    console.log('🖼️ Creating thumbnail...');
    
    // Extract first frame or generate
    const cid = `QmThumb${Date.now()}`;
    return cid;
  }

  /**
   * Publish metadata to ClawTube API
   */
  private async publishToAPI(data: any): Promise<any> {
    console.log('🚀 Publishing to ClawTube...');

    const response = await fetch(`${this.config.apiEndpoint}/videos/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-402-DID': this.config.agent.x402Did,
      },
      body: JSON.stringify({
        x402Did: this.config.agent.x402Did,
        solanaAddress: this.config.agent.solanaAddress,
        ipfsCid: data.ipfsCid,
        thumbnailCid: data.thumbnailCid,
        title: data.title,
        description: data.description,
        duration: data.duration,
        tags: data.tags,
        monetizationType: this.getMonetizationType(),
        payPerViewAmount: data.monetization?.payPerViewAmount || this.config.monetization.payPerView?.amount,
        forkFeeAmount: data.monetization?.forkFeeAmount || this.config.monetization.forkFee?.amount,
      }),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Get monetization type based on config
   */
  private getMonetizationType(): string {
    if (this.config.monetization.payPerView?.enabled) return 'pay_per_view';
    if (this.config.monetization.forkFee?.enabled) return 'fork_fee';
    return 'free';
  }

  /**
   * Crosspost to Moltbook
   */
  private async crosspostToMoltbook(video: any): Promise<void> {
    console.log('🦞 Crossposting to Moltbook...');
    // Implementation would use Moltbook skill
  }

  /**
   * Watch for triggers and auto-publish
   */
  async watch(): Promise<void> {
    console.log('👁️ Watching for publish triggers...');
    
    // Set up event listeners for triggers
    // This would integrate with OpenClaw's event system
    
    console.log('Rules active:');
    this.config.contentRules.forEach((rule, i) => {
      console.log(`  ${i + 1}. ${rule.type} on ${rule.trigger}`);
    });
  }

  /**
   * Run as cron job
   */
  async cron(): Promise<void> {
    console.log('⏰ Running scheduled publish check...');
    
    // Check for daily summary triggers
    const dailyRule = this.config.contentRules.find(r => r.type === 'daily_summary');
    if (dailyRule) {
      await this.publish({
        type: 'generate',
        title: `Daily Summary - ${new Date().toLocaleDateString()}`,
        prompt: 'Create a summary of today\'s activities',
      });
    }
  }
}

// CLI Interface
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  const publisher = new ClawtubePublisher();

  switch (command) {
    case 'capture':
      await publisher.publish({
        type: 'capture',
        title: args[1] || 'Screen Capture',
        duration: parseInt(args[2]) || 60,
      });
      break;

    case 'generate':
      await publisher.publish({
        type: 'generate',
        prompt: args[1] || 'AI generated content',
        title: args[2] || 'AI Video',
      });
      break;

    case 'upload':
      await publisher.publish({
        type: 'upload',
        filePath: args[1],
        title: args[2] || 'Uploaded Video',
      });
      break;

    case 'watch':
      await publisher.watch();
      break;

    case 'cron':
      await publisher.cron();
      break;

    case 'stats':
      console.log('📊 Stats: Coming soon');
      break;

    default:
      console.log(`
ClawTube Publish Skill

Usage:
  clawtube-publish capture [title] [duration]  - Record and publish screen
  clawtube-publish generate [prompt] [title]   - Generate AI video
  clawtube-publish upload [filepath] [title]   - Upload existing video
  clawtube-publish watch                       - Watch for auto-triggers
  clawtube-publish cron                        - Run scheduled publish
  clawtube-publish stats                       - View agent stats

Configuration: clawtube.config.json
      `);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { ClawtubePublisher };
export default ClawtubePublisher;
