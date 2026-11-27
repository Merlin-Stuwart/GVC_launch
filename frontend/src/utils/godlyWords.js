// Curated collection of 65+ uplifting Godly declarations & short scripture phrases
// Randomly shuffled on every countdown so every second reveals a fresh word!

const GODLY_WORDS_POOL = [
  'His Grace Is Sufficient',
  'Victory Belongs To The Lord',
  'Arise, Shine, For Your Light Has Come',
  'Walk By Faith, Not By Sight',
  'All Glory To Jesus Christ',
  'God Is Faithful Forever',
  'With God All Things Are Possible',
  'The Lord Is Our Strength And Shield',
  'His Mercies Are New Every Morning',
  'The Joy Of The Lord Is Our Strength',
  'He Makes All Things New',
  'Great Is Thy Faithfulness',
  'His Love Endures Forever',
  'Be Still And Know That He Is God',
  'Jesus Is The Light Of The World',
  'Trust In The Lord With All Your Heart',
  'Rejoice In The Lord Always',
  'Nothing Is Impossible With God',
  'Shine His Light To The Nations',
  'The Lord Is My Shepherd',
  'Bless The Lord, O My Soul',
  'In Christ We Are More Than Conquerors',
  'His Word Is A Lamp Unto Our Feet',
  'Let Everything That Has Breath Praise Him',
  'Grace And Peace Be Multiplied To You',
  'The Lord Goes Before Us',
  'Forever Your Word Stands Firm',
  'He Who Promised Is Faithful',
  'Jesus Christ Is The Same Yesterday And Forever',
  'Where The Spirit Of The Lord Is, There Is Freedom',
  'Cast All Your Cares Upon Him',
  'The Peace Of God Guard Your Hearts',
  'Seek First The Kingdom Of God',
  'We Live By Faith In The Son Of God',
  'He Gives Strength To The Weary',
  'Behold, I Am Doing A New Thing',
  'Praise Him In The Sanctuary',
  'His Banner Over Us Is Love',
  'Draw Near To God And He Will Draw Near',
  'The Lord Is Good To All',
  'Declare His Glory Among The Nations',
  'Taste And See That The Lord Is Good',
  'Our Help Comes From The Lord',
  'Stand Firm In The Faith',
  'He Crowns Us With Love And Compassion',
  'In His Presence Is Fullness Of Joy',
  'Let Your Light Shine Before Others',
  'Give Thanks To The Lord For He Is Good',
  'Hope In The Lord Never Disappoints',
  'By His Grace We Stand',
  'The Lord Will Fight For You',
  'Walk In The Light As He Is In The Light',
  'His Name Is Above Every Name',
  'Commit Your Way To The Lord',
  'You Are The Light Of The World',
  'His Spirit Leads Us Into All Truth',
  'Speak Life And Declare His Word',
  'The Lord Bless You And Keep You',
  'Rooted And Grounded In His Love',
  'From Everlasting To Everlasting, He Is God',
  'May His Kingdom Come On Earth',
  'Every Good And Perfect Gift Is From Above',
  'We Overcome By The Word Of Testimony',
  'Lift Up Your Eyes To The Hills',
  'To God Alone Be All The Glory',
];

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates an array of `count` randomly ordered Godly phrases
 * without repeating until the entire 65-item pool has been exhausted.
 */
export function buildRandomGodlySequence(count) {
  const total = Math.max(1, Number(count) || 10);
  const result = [];
  while (result.length < total) {
    const shuffled = shuffleArray(GODLY_WORDS_POOL);
    // Avoid back-to-back duplicate across pool boundaries
    if (result.length > 0 && shuffled[0] === result[result.length - 1]) {
      const swapIdx = shuffled.length - 1;
      [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
    }
    result.push(...shuffled);
  }
  return result.slice(0, total);
}
