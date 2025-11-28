# Knowledge Base Search - How It Works

## Overview

When you provide a query (via chat, email, or API), the system searches the Knowledge Base using a **relevance scoring algorithm** that matches your query against article titles, content, summaries, and tags.

## Search Flow

### Step 1: Query Processing

1. **Input**: Your query (e.g., "How to reset password?")
2. **Normalization**:
   - Converted to lowercase
   - Split into words
   - Words shorter than 2 characters are filtered out

### Step 2: Database Query

- Fetches all **published** articles from the database
- Applies category filter (if specified)
- Gets up to `limit * 2` articles (for relevance filtering)

### Step 3: Relevance Scoring

Each article gets a **relevance score** (0.0 to 1.0) based on multiple factors:

#### Scoring Weights:

| Match Type               | Score | Description                                    |
| ------------------------ | ----- | ---------------------------------------------- |
| **Exact Title Match**    | +1.0  | Query exactly matches article title            |
| **Title Contains Query** | +0.6  | Article title contains your query              |
| **Query Contains Title** | +0.5  | Your query contains the article title          |
| **Title Word Matches**   | +0.4  | Individual words match between title and query |
| **Tag Matches**          | +0.2  | Query words match article tags                 |
| **Summary Match**        | +0.15 | Query found in article summary                 |
| **Content Match**        | +0.1  | Query found in article content                 |
| **Word Frequency**       | +0.1  | Multiple query words appear in content         |

#### Example Scoring:

**Query**: "password reset"

**Article 1**: "How to Reset Your Password"

- Title contains query: +0.6
- Word matches ("password", "reset"): +0.4
- **Total Score: 1.0** ✅

**Article 2**: "Account Security Settings"

- Word match ("password" in content): +0.1
- **Total Score: 0.1** ❌ (below threshold)

### Step 4: Filtering & Ranking

1. **Filter by Threshold**:

   - First attempt: **50% relevance** (0.5) - only highly relevant articles
   - If no results: **30% relevance** (0.3) - more lenient matching

2. **Sort by Score**: Highest relevance first

3. **Limit Results**: Top 3-5 articles (configurable)

### Step 5: Return Results

Returns articles that meet the minimum relevance threshold, sorted by score.

## Two-Stage Search Strategy

The system uses a **two-stage approach** to balance precision and recall:

### Stage 1: High Precision (50% threshold)

- Only returns articles with **50%+ relevance**
- Prevents showing irrelevant results
- Used first to avoid ticket creation if highly relevant article exists

### Stage 2: Lower Precision (30% threshold)

- Falls back to **30% relevance** if Stage 1 finds nothing
- Catches more articles that might be relevant
- Still filters out completely irrelevant content

## Example Search Scenarios

### Scenario 1: Exact Match

**Query**: "password reset"
**Article**: "Password Reset Guide"

- Exact title match: **100% relevance** ✅
- **Result**: Article returned immediately

### Scenario 2: Partial Match

**Query**: "how do I change my password"
**Article**: "Password Reset Instructions"

- Title word matches ("password"): **~40% relevance** ✅
- **Result**: Article returned (if above 30% threshold)

### Scenario 3: Content Match

**Query**: "forgot my login"
**Article**: "Account Recovery - What to do when you forget your login"

- Title word matches: **~30% relevance** ✅
- Content contains query words: **+10% relevance**
- **Total: ~40% relevance** ✅
- **Result**: Article returned

### Scenario 4: No Match

**Query**: "how to install software"
**Article**: "Password Security Best Practices"

- No matching words: **0% relevance** ❌
- **Result**: Article filtered out

## Search Features

### ✅ What It Does:

- **Case-insensitive**: "Password" = "password" = "PASSWORD"
- **Partial matching**: "reset" matches "resetting", "reset", "resets"
- **Multi-word queries**: Handles phrases like "how to reset password"
- **Tag matching**: Searches article tags for keywords
- **Content search**: Searches full article content, not just title

### ❌ What It Doesn't Do:

- **No fuzzy matching**: "pasword" won't match "password" (typos not handled)
- **No synonyms**: "login" and "sign in" are treated as different
- **No stemming**: "reset" and "resetting" are matched via substring, not linguistic stemming
- **No AI semantic search**: Uses keyword matching, not semantic understanding

## Integration Points

### 1. Chat Interface (`/chat`)

- User types query → KB search → Shows articles if found
- If articles found: **Prevents ticket creation**

### 2. Email Pipeline (`email-pipeline.service.js`)

- Email content → KB search → Sends articles via email if found
- If articles found: **Prevents ticket creation**

### 3. API Endpoint (`/api/knowledge-base/search`)

- Direct API call → KB search → Returns JSON results

## Performance

- **Database Query**: Fetches all published articles (fast with index)
- **Relevance Calculation**: Done in-memory (JavaScript)
- **Typical Response Time**: < 100ms for 100 articles

## Search Logging

Every search is logged to `knowledge_base_interactions` table:

- Query text
- Article IDs returned
- Timestamp
- User email (if available)

## Customization

### Adjust Relevance Threshold

```javascript
// In pipeline.service.js
kbResults = await searchArticles(userMessage, {
  limit: 3,
  minRelevance: 0.5, // Change this (0.0 to 1.0)
});
```

### Change Number of Results

```javascript
kbResults = await searchArticles(userMessage, {
  limit: 5, // Change this (default: 5)
  minRelevance: 0.3,
});
```

### Filter by Category

```javascript
kbResults = await searchArticles(userMessage, {
  limit: 3,
  category: "Technical", // Only search in this category
  minRelevance: 0.3,
});
```

## Limitations & Future Improvements

### Current Limitations:

1. **Keyword-based only**: No semantic understanding
2. **No typo tolerance**: Exact substring matching
3. **No synonym support**: "login" ≠ "sign in"
4. **No phrase detection**: Doesn't understand "how to" vs "how do I"

### Potential Improvements:

1. **Vector embeddings**: Use AI to understand semantic meaning
2. **Fuzzy matching**: Handle typos (e.g., Levenshtein distance)
3. **Synonym expansion**: Map "login" → "sign in", "authenticate"
4. **Query expansion**: "password reset" → "password", "reset", "change password"
5. **Machine learning**: Learn from user feedback to improve ranking

## Testing the Search

### Test via Chat:

1. Go to `/chat`
2. Type a query (e.g., "password reset")
3. Check console logs for relevance scores

### Test via API:

```bash
curl -X POST http://localhost:3000/api/knowledge-base/search \
  -H "Content-Type: application/json" \
  -d '{"query": "password reset"}'
```

### Test via Script:

```javascript
import { searchArticles } from "./services/knowledge-base.service.js";

const results = await searchArticles("password reset", {
  limit: 5,
  minRelevance: 0.3,
});

console.log(results);
```

## Debugging

Check server console logs for:

- `📚 KB Search: Found X published articles`
- `🎯 Exact title match found`
- `📌 Title contains query`
- `🔤 Word matches`
- `📋 All articles with relevance scores`
- `✅ Filtered to X articles meeting Y% threshold`
