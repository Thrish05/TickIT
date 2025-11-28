import dotenv from 'dotenv';
import { google } from 'googleapis';
import readline from 'readline';

dotenv.config({ path: 'D:/MyHome/TickIT/.env' }); // Load environment variables

const oauth2Client = new google.auth.OAuth2(
  process.env.GMAIL_CLIENT_ID,
  process.env.GMAIL_CLIENT_SECRET,
  'https://developers.google.com/oauthplayground' // OAuth playground redirect
)

const SCOPES = ['https://mail.google.com/']

async function getNewToken() {
  console.log('🎯 Gmail Token Generator')
  console.log('=======================')
  
  // Check if we have client ID and secret
  if (!process.env.GMAIL_CLIENT_ID || !process.env.GMAIL_CLIENT_SECRET) {
    console.log('❌ Missing GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET in .env.local')
    console.log('💡 Get them from: https://console.cloud.google.com/apis/credentials')
    return
  }

  console.log('✅ Client ID and Secret found')
  
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent' // Force to get refresh token every time
  })

  console.log('\n🔗 Authorize this app by visiting this URL:')
  console.log(authUrl)
  console.log('\n📝 After authorizing, you will get a code. Paste it below:')

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })

  rl.question('Enter authorization code: ', async (code) => {
    try {
      const { tokens } = await oauth2Client.getToken(code)
      
      console.log('\n🎉 SUCCESS! Here are your tokens:')
      console.log('================================')
      console.log('🔄 REFRESH_TOKEN:', tokens.refresh_token)
      console.log('🔑 ACCESS_TOKEN:', tokens.access_token)
      console.log('\n💾 Add this to your .env.local file:')
      console.log(`GMAIL_REFRESH_TOKEN=${tokens.refresh_token}`)
      
      // Test the new token
      oauth2Client.setCredentials(tokens)
      const gmail = google.gmail({ version: 'v1', auth: oauth2Client })
      const profile = await gmail.users.getProfile({ userId: 'me' })
      console.log(`\n✅ Verified: Connected to ${profile.data.emailAddress}`)
      
    } catch (error) {
      console.error('❌ Failed to get tokens:', error.message)
    } finally {
      rl.close()
    }
  })
}

getNewToken()