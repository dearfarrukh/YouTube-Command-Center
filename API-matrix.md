# YouTube Command Center 2027 · API feasibility

Phase 1 desk review of official documentation. Availability means a documented route exists. No account, quota, report types, browser download redirects or entitlements were tested. No demo values are evidence of availability.

## Official references

- Data v3 — [channels](https://developers.google.com/youtube/v3/docs/channels), [playlist items](https://developers.google.com/youtube/v3/docs/playlistItems/list), [videos](https://developers.google.com/youtube/v3/docs/videos)
- Analytics — [valid channel report tables](https://developers.google.com/youtube/analytics/channel_reports), [query](https://developers.google.com/youtube/analytics/reference/reports/query), [dimensions](https://developers.google.com/youtube/analytics/dimensions), [metrics](https://developers.google.com/youtube/analytics/metrics)
- Reporting — [channel schemas](https://developers.google.com/youtube/reporting/v1/reports/channel_reports), [coverage and lifespan](https://developers.google.com/youtube/reporting/v1/reports/), [job creation](https://developers.google.com/youtube/reporting/v1/reference/rest/v1/jobs/create)
- Security — [Google Identity Services token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies)

## Sources and limits

Each row describes a report family. Use the linked channel tables to validate individual combinations. Never request all fields together or assume a channel report admits a video filter.

|Output|Route and fields|Availability and interpretation|
|---|---|---|
|Authorized identity and subscriber stock|Data channels.list with mine=true, id, snippet, contentDetails, statistics|Require exact approved channel ID. subscriberCount may be rounded or hidden. Timestamp this snapshot separately from net changes.|
|Master list|Data relatedPlaylists.uploads → playlistItems.list → videos.list|Follow nextPageToken in pages of up to 50 and batch IDs. Preserve IDs for omitted or unavailable resources. Avoid search as an inventory.|
|Metadata and status|Data snippet, contentDetails.duration, status, liveStreamingDetails, statistics|Title, description, tags, thumbnail, category, privacy, processing status, future publishAt if present, ISO duration, lifetime views/likes/comments. Derive URL from ID. Separate playlist addition, publishedAt, recording and scheduled times. Exact original upload date can be unavailable.|
|Format|Analytics creatorContentType where supported, Data live fields|Keep unknown values. Duration alone cannot establish a Short. Distinguish engagedViews from views, especially around the March 2025 Shorts counting change.|
|Channel and video trends|Analytics day or month, separate video dimension or video filter, views, engagedViews, estimatedMinutesWatched, averageViewDuration, averageViewPercentage|Use permitted basic activity and time reports separately. Hours = minutes / 60. Query aggregate averages directly. Derive weeks and years from daily additive data, flag partial bins.|
|Comparisons and rankings|Derived from dated activity and publication dates|Compare adjacent equal complete periods. Compare first 7 or 28 calendar days only for videos old enough, label partial first day. Rank within a complete inventory and exclude missing values.|
|Engagement, subscriber flow|Analytics likes, comments, shares, subscribersGained, subscribersLost|Net = gains minus losses. Video attribution excludes some channel-level actions. Counts differ from current Data totals. Comment text would need separate Data commentThreads permission checks and pagination. Default to counts.|
|Impressions and CTR|Reporting channel_reach_basic_a1 or channel_reach_combined_a1, video_thumbnail_impressions and video_thumbnail_impressions_ctr|Conditional on returned types and history. Weight rate by eligible impressions after normalizing units. Never use total views as the click numerator.|
|Traffic, search terms, suggested IDs, external referrers|Analytics insightTrafficSourceType then insightTrafficSourceDetail filtered to YT_SEARCH, RELATED_VIDEO or EXT_URL|Detail reports have a 25-result cap. Use available bulk traffic reports for broader coverage. Suppressed rows cannot be reconstructed.|
|Countries and regions|Analytics country, eligible province reports, views, estimatedMinutesWatched, averageViewDuration|Separate country activity from supported regional filters. Province coverage is limited. City rows are ranked and limited to 250. US DMA requires a US filter.|
|Demographics|Analytics ageGroup and gender with viewerPercentage|Privacy thresholds and signed-in populations limit coverage. Do not infer absolute viewers from shares.|
|Devices, OS, subscription, playback|Analytics deviceType, operatingSystem, subscribedStatus, insightPlaybackLocationType in compatible reports|Request separately when required. Subscription breakdown describes activity, not unique subscribers.|
|Subtitle use|Reporting channel_subtitles_a3 with subtitle_language and subtitle_language_autotranslated|Use documented language codes. Keep unknowns distinct from no captions.|
|Retention|Analytics elapsedVideoTimeRatio with a single video filter, audienceWatchRatio, relativeRetentionPerformance|Query per video on demand. Replays can push ratios above 100%. Relative performance is not a channel-average curve.|
|Playlists, sharing, end screens|Analytics playlist reports and sharingService, Reporting channel_end_screens_a2|Separate in-playlist activity from aggregate video metrics. Keep element clicks and impressions separate from cards.|
|Revenue, CPM, RPM|Analytics estimatedRevenue, cpm, playbackBasedCpm in supported monetary reports|Requires earnings access and monetary read-only authorization. Label currency and estimates. A derived revenue per thousand views must document denominator and exclusions. Use engaged views for Shorts where appropriate. Do not claim Studio parity.|
|Monetization eligibility|Manual Studio Earn snapshot|Ordinary watch hours and Shorts views cannot certify valid public hours, eligible Shorts views or YPP status.|
|Unique, returning, new, casual and regular viewers|Manual Studio import when available|No equivalent in reviewed channel report tables. Never sum unique viewers across time.|
|When viewers are online, other channels and videos watched|Manual Studio snapshot if available|No equivalent in reviewed tables. Hourly activity or referral sources cannot substitute for these panels.|

## Data contract

Label each field with channel, optional video ID, inclusive Pacific dates, retrieval timestamp, last complete day, unit, report version, source and coverage. Keep a reason for each blank such as withheld, unsupported, delayed, unauthorized or failed. Only explicit measured zeros count as zero. Use common complete dates for comparisons. Do not average percentages or daily averages without the exact denominators. Separate manual records from API and derived fields and reject mismatched channels or periods.

New jobs normally backfill the preceding 30 days. Allow up to 48 hours for initial delivery. Historical files expire 30 days after generation and regular files after 60. Record gaps and superseding files. Lifetime reach cannot be promised. Test authenticated download redirects from both permitted origins without leaking bearer headers. If blocked by CORS, offer local CSV import and explain the gap. No proxy or server without separate approval.
