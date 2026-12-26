// The next-step story on the home page (src/site/story). Inlined right after its box by scripts/place-home.mjs, so the
// section has its full height from the first paint.
import { startStory, storyMarkup } from '../src/site/story/story.js';

const root = document.getElementById('story');
root.innerHTML = storyMarkup();
startStory(root);
