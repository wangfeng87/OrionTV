#import <React/RCTViewManager.h>

@interface RCT_EXTERN_MODULE(OrionTVNativePlayerManager, RCTViewManager)

RCT_EXPORT_VIEW_PROPERTY(url, NSString)
RCT_EXPORT_VIEW_PROPERTY(title, NSString)
RCT_EXPORT_VIEW_PROPERTY(subtitle, NSString)
RCT_EXPORT_VIEW_PROPERTY(initialPositionMillis, NSNumber)
RCT_EXPORT_VIEW_PROPERTY(introEndTimeMillis, NSNumber)
RCT_EXPORT_VIEW_PROPERTY(outroStartTimeMillis, NSNumber)
RCT_EXPORT_VIEW_PROPERTY(playbackRate, NSNumber)
RCT_EXPORT_VIEW_PROPERTY(episodes, NSArray)
RCT_EXPORT_VIEW_PROPERTY(currentEpisodeIndex, NSNumber)
RCT_EXPORT_VIEW_PROPERTY(sources, NSArray)
RCT_EXPORT_VIEW_PROPERTY(currentSource, NSString)

RCT_EXPORT_VIEW_PROPERTY(onPlaybackStatus, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onVideoError, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onSelectEpisode, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onSelectSource, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onRateChange, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onMarkIntro, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onMarkOutro, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onClearIntro, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onClearOutro, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onDismiss, RCTDirectEventBlock)

RCT_EXTERN_METHOD(pause:(nonnull NSNumber *)reactTag)
RCT_EXTERN_METHOD(play:(nonnull NSNumber *)reactTag)

@end
