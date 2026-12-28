// pdf_extract.m — Native macOS PDFKit extractor for YÊ XINH
// Modes:
//   pdf_extract info <pdf>           -> JSON {ok, page_count, total_chars, has_text, pages:[{page, text, marked_spans}]}
//   pdf_extract render <pdf> <p1> <out.png> [scale]

#import <Foundation/Foundation.h>
#import <PDFKit/PDFKit.h>
#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>

static void printJSON(id obj) {
    NSData *d = [NSJSONSerialization dataWithJSONObject:obj options:0 error:nil];
    if (d) {
        fwrite(d.bytes, 1, d.length, stdout);
        printf("\n");
    }
}

static BOOL isColoredOrHighlighted(NSDictionary *attrs) {
    id bg = attrs[NSBackgroundColorAttributeName];
    if (bg && [bg isKindOfClass:[NSColor class]]) {
        NSColor *rgb = [(NSColor *)bg colorUsingColorSpace:[NSColorSpace sRGBColorSpace]];
        if (rgb && rgb.alphaComponent > 0.15) {
            // ignore pure white background
            if (!(rgb.redComponent > 0.95 && rgb.greenComponent > 0.95 && rgb.blueComponent > 0.95)) {
                return YES;
            }
        }
    }
    id fg = attrs[NSForegroundColorAttributeName];
    if (fg && [fg isKindOfClass:[NSColor class]]) {
        NSColor *rgb = [(NSColor *)fg colorUsingColorSpace:[NSColorSpace sRGBColorSpace]];
        if (rgb) {
            CGFloat mx = MAX(rgb.redComponent, MAX(rgb.greenComponent, rgb.blueComponent));
            CGFloat mn = MIN(rgb.redComponent, MIN(rgb.greenComponent, rgb.blueComponent));
            if (mx - mn > 0.28) return YES;
        }
    }
    NSNumber *u = attrs[NSUnderlineStyleAttributeName];
    if (u && u.integerValue > 0) return YES;
    return NO;
}

int main(int argc, const char * argv[]) {
    @autoreleasepool {
        if (argc < 3) {
            printJSON(@{@"ok": @NO, @"error": @"Usage: pdf_extract info <pdf> | render <pdf> <page> <out.png> [scale]"});
            return 1;
        }
        NSString *mode = [NSString stringWithUTF8String:argv[1]];
        NSString *pdfPath = [NSString stringWithUTF8String:argv[2]];
        NSURL *url = [NSURL fileURLWithPath:pdfPath];
        PDFDocument *doc = [[PDFDocument alloc] initWithURL:url];
        if (!doc) {
            printJSON(@{@"ok": @NO, @"error": @"Không thể mở file PDF (file bị lỗi, bị mã hóa hoặc sai định dạng)."});
            return 2;
        }

        if ([mode isEqualToString:@"info"]) {
            NSInteger count = doc.pageCount;
            NSInteger totalChars = 0;
            NSMutableArray *pagesArr = [NSMutableArray array];
            BOOL checkMarks = (argc >= 4 && strcmp(argv[3], "--marks") == 0);

            for (NSInteger i = 0; i < count; i++) {
                PDFPage *page = [doc pageAtIndex:i];
                NSString *txt = page.string ?: @"";
                NSString *trimmed = [txt stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
                totalChars += (NSInteger)trimmed.length;

                NSMutableArray *marked = [NSMutableArray array];
                if (checkMarks && trimmed.length > 0) {
                    NSAttributedString *as = page.attributedString;
                    if (as && as.length > 0) {
                        NSUInteger idx = 0;
                        NSMutableString *curSpan = [NSMutableString string];
                        while (idx < as.length) {
                            NSRange r = NSMakeRange(0, 0);
                            NSDictionary *attrs = [as attributesAtIndex:idx effectiveRange:&r];
                            NSString *sub = [as.string substringWithRange:r];
                            if (isColoredOrHighlighted(attrs)) {
                                [curSpan appendString:sub];
                            } else {
                                NSString *cl = [curSpan stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
                                if (cl.length >= 2) [marked addObject:cl];
                                [curSpan setString:@""];
                            }
                            idx = r.location + MAX((NSUInteger)1, r.length);
                        }
                        NSString *cl = [curSpan stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
                        if (cl.length >= 2) [marked addObject:cl];
                    }
                }
                [pagesArr addObject:@{
                    @"page": @(i + 1),
                    @"text": txt,
                    @"marked_spans": marked
                }];
            }

            printJSON(@{
                @"ok": @YES,
                @"page_count": @(count),
                @"total_chars": @(totalChars),
                @"has_text": @(totalChars > 20),
                @"pages": pagesArr
            });
            return 0;
        }

        if ([mode isEqualToString:@"render"] && argc >= 5) {
            NSInteger pageNum = atoi(argv[3]);
            NSString *outPath = [NSString stringWithUTF8String:argv[4]];
            double scale = (argc >= 6) ? atof(argv[5]) : 2.0;
            if (pageNum < 1 || pageNum > doc.pageCount) {
                printJSON(@{@"ok": @NO, @"error": @"Invalid page number"});
                return 3;
            }
            PDFPage *page = [doc pageAtIndex:pageNum - 1];
            CGRect bounds = [page boundsForBox:kPDFDisplayBoxMediaBox];
            size_t w = (size_t)ceil(bounds.size.width * scale);
            size_t h = (size_t)ceil(bounds.size.height * scale);
            CGColorSpaceRef cs = CGColorSpaceCreateDeviceRGB();
            CGContextRef ctx = CGBitmapContextCreate(NULL, w, h, 8, w * 4, cs, (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
            CGContextSetRGBFillColor(ctx, 1, 1, 1, 1);
            CGContextFillRect(ctx, CGRectMake(0, 0, w, h));
            CGContextScaleCTM(ctx, scale, scale);
            [page drawWithBox:kPDFDisplayBoxMediaBox toContext:ctx];
            CGImageRef img = CGBitmapContextCreateImage(ctx);
            CGImageDestinationRef dest = CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:outPath], CFSTR("public.png"), 1, NULL);
            CGImageDestinationAddImage(dest, img, NULL);
            BOOL ok = CGImageDestinationFinalize(dest);
            CFRelease(dest);
            CGImageRelease(img);
            CGContextRelease(ctx);
            CGColorSpaceRelease(cs);
            printJSON(@{@"ok": @(ok), @"out": outPath});
            return ok ? 0 : 4;
        }

        printJSON(@{@"ok": @NO, @"error": @"Unknown mode"});
        return 1;
    }
}
