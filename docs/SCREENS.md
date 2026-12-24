# The screens in the corner

31 screens. Each one has a number.

![The pile with its numbers](screens.jpg)

Not in the picture: **4**, **22** and **29** are turned away. **21**, **24** and **27** are the small orange counters.

To see the numbers in the gallery itself, add `?screens` to its address.

## Change what a screen shows
1. Open `src/corner-screens.js`.
2. Find the number.
3. Change the word in quotes. Save.

```js
10: ['static', 'green', 0.8],
//    what      tint    brightness
```

| What | You see |
|---|---|
| `'static'` | Snow |
| `'bars'` | Slow rolling bands |
| `'glow'` | On, but empty |
| `'trace'` | A thin moving line |
| `'count'` | Orange figures |
| `'meter'` | A needle |
| `'off'` | Dark glass |
| `'my-clip.mp4'` | Your video |
| `'my-photo.jpg'` | Your picture |

Tints: `cool` `green` `lilac` `warm` `amber` `phosphor`. Brightness: `1` is normal, `0.5` is half.

## Add your own video
1. Make it small, with the line below.
2. Put the file in `public/corner/videos/`.
3. Write its name on a screen: `10: ['my-clip.mp4', 'cool'],`

```
ffmpeg -ss 0 -t 8 -i my-clip.mov -an -vf "fps=15,scale=320:240:force_original_aspect_ratio=increase,crop=320:240" -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 30 -movflags +faststart my-clip.mp4
```

`-ss 0` is where it starts, `-t 8` how long it is. Both in seconds.

**What works well**
- 6 to 12 seconds. It loops.
- 320 x 240, 15 frames a second. About 0.1 MB.
- One clear thing on a dark background. White backgrounds light up the whole corner.
- All files together under 1.5 MB.
- Four files at most. More than that: see the next part.
- No sound. The screens are always silent.

The same video can be on many screens.

## Four videos in one file
Better for phones: they only have to play one. `nature.mp4` is made like this.

1. Make four small videos with the line above: `1.mp4` to `4.mp4`, all equally long.
2. Put them together:

```
ffmpeg -i 1.mp4 -i 2.mp4 -i 3.mp4 -i 4.mp4 -filter_complex "xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0:shortest=1" -an -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 30 -movflags +faststart four.mp4
```

3. At the bottom of `src/corner-screens.js`, add: `'four.mp4': [2, 2]`
4. Pick one with its number: `10: ['four.mp4 3', 'cool'],`

1 is top left, 2 top right, 3 bottom left, 4 bottom right.

## One video over many screens
Write `spread` after the name, on every screen that should be part of it:

```js
8: ['my-clip.mp4 spread', 'cool'],
9: ['my-clip.mp4 spread', 'cool'],
10: ['my-clip.mp4 spread', 'cool'],
```

Each screen shows its piece of the whole.

## Good to know
- Videos load after **Enter**. They only run when the visitor is near.
- A video that can't play shows snow.
- Closer to the corner the pictures get worse, on purpose.
- How bright everything is: `BRIGHT` in `src/corner-tubes.js`. How much it lights the hall: `LIGHT` in `src/screens.js`.
