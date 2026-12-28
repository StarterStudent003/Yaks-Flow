export interface Lesson { id: string; title: string; mins: number; body: string[] }
export const LESSONS: Lesson[] = [
  { id: 'what', title: 'What the forex market is', mins: 4, body: [
    'Forex is the market where one currency is exchanged for another. Businesses use it to pay for imports, banks use it to manage reserves, and traders use it to speculate on price moves.',
    'It has no single exchange. Banks, brokers and funds trade with each other electronically, which is why it runs from Monday morning in Asia to Friday evening in New York.',
    'It is the largest financial market in the world by daily turnover. That means prices on major pairs are usually easy to trade, but it does not mean trading is easy or safe.',
  ] },
  { id: 'quote', title: 'How to read a currency quote', mins: 5, body: [
    'A pair such as EUR/USD shows how many US dollars one euro costs. The first currency is the base, the second is the quote. If EUR/USD is 1.1000, one euro costs 1.10 dollars.',
    'Every quote has two prices. The bid is what you get when you sell, the ask is what you pay when you buy. The gap between them is the spread, and it is a cost you pay on every trade.',
    'Buying a pair means you expect the base currency to rise against the quote currency. Selling means you expect it to fall.',
  ] },
  { id: 'pips', title: 'Pips, lots and leverage', mins: 6, body: [
    'A pip is the usual unit of price movement. For most pairs it is the fourth decimal place (0.0001). For pairs with the yen it is the second (0.01).',
    'Trade size is measured in lots. One standard lot is 100,000 units of the base currency, a mini lot is 10,000 and a micro lot is 1,000. On EUR/USD, one pip on one standard lot is worth about 10 US dollars.',
    'Leverage lets you control a large position with a small deposit, called margin. With 1:100 leverage, 1,000 dollars controls 100,000 dollars. It magnifies losses exactly as much as gains, and it is the most common reason beginners lose their accounts.',
  ] },
  { id: 'orders', title: 'Order types', mins: 4, body: [
    'A market order buys or sells right now at the best available price. A pending order waits until price reaches a level you chose.',
    'A limit order buys below the market or sells above it. A stop order buys above the market or sells below it, and is used to join a breakout.',
    'A stop loss closes a trade at a loss you decided in advance. A take profit closes it at a target. Placing a stop loss before you enter is the single most important habit in this lesson plan.',
  ] },
  { id: 'risk', title: 'Risk management', mins: 7, body: [
    'Professional traders decide how much they can lose before they decide how much they could win. A common rule is to risk no more than one to two percent of the account on a single trade.',
    'Losses hurt more than they look. A 50 percent loss needs a 100 percent gain to recover, which is why protecting the account comes before growing it. The drawdown calculator on the Tools page shows this for any figure.',
    'Position size comes from your stop loss, not from your feelings. Use the position size calculator: enter the balance, the percent you accept to lose and the distance to your stop, and it returns the lot size.',
  ] },
  { id: 'charts', title: 'Reading charts', mins: 6, body: [
    'A candlestick shows four prices for a period: open, high, low and close. The body is the move between open and close, and the thin lines, called wicks, show how far price travelled.',
    'A trend is a series of higher highs and higher lows (up) or lower highs and lower lows (down). Support is a level where price has stopped falling before. Resistance is where it has stopped rising.',
    'Charts show what has happened, not what will happen. They help you choose where to enter, where you are wrong, and how far a trade may travel.',
  ] },
  { id: 'news', title: 'What moves prices', mins: 5, body: [
    'Currencies move on interest rates, inflation, jobs, growth and politics. When a central bank raises rates, its currency often strengthens because holding it pays more.',
    'Scheduled reports such as inflation and employment can move prices within seconds and widen spreads. Many traders avoid opening new positions just before a major release.',
    'Watching live news, as on this website, helps you understand why the market is moving. It does not tell you which way it will go next.',
  ] },
  { id: 'mind', title: 'Psychology and a trading plan', mins: 6, body: [
    'Most trading mistakes are emotional: moving a stop loss, doubling after a loss, trading because you are bored. A written plan removes decisions made in the moment.',
    'A plan states what you trade, when you trade, how much you risk, where you enter and exit, and when you stop for the day. The pre-trade checklist on the Tools page is a starting point.',
    'Practise on a demo account first and keep a journal of every trade. Review it weekly. Skill comes from reviewing your own results, not from finding a perfect strategy.',
  ] },
];

export interface Term { t: string; d: string }
export const GLOSSARY: Term[] = [
  { t: 'Ask', d: 'The price at which you can buy. It is always slightly higher than the bid.' },
  { t: 'Base currency', d: 'The first currency in a pair. In EUR/USD it is the euro.' },
  { t: 'Bid', d: 'The price at which you can sell.' },
  { t: 'Broker', d: 'The company that gives you access to the market and executes your orders.' },
  { t: 'Candlestick', d: 'A chart symbol showing the open, high, low and close of a period.' },
  { t: 'Central bank', d: 'The institution that sets interest rates and manages a country\'s money supply, such as the US Federal Reserve.' },
  { t: 'CFD', d: 'Contract for difference. A product that pays the price change of an asset without you owning it. Losses can be large.' },
  { t: 'Demo account', d: 'A practice account with virtual money and real prices.' },
  { t: 'Drawdown', d: 'The fall in your account from its highest value to a later low, usually shown as a percent.' },
  { t: 'Equity', d: 'Your account balance plus or minus the profit or loss of open trades.' },
  { t: 'Exotic pair', d: 'A pair with a currency from a smaller economy, such as USD/NGN. Spreads are usually wider.' },
  { t: 'Expectancy', d: 'The average amount you expect to win or lose per trade over many trades.' },
  { t: 'Fundamental analysis', d: 'Judging price by economic facts such as rates, inflation and growth.' },
  { t: 'Hedging', d: 'Opening a position to reduce the risk of another one.' },
  { t: 'Inflation', d: 'The rate at which prices rise. High inflation often leads central banks to raise rates.' },
  { t: 'Leverage', d: 'Using borrowed exposure to control a larger position than your deposit. It increases both profit and loss.' },
  { t: 'Limit order', d: 'An order to buy below, or sell above, the current price.' },
  { t: 'Liquidity', d: 'How easily an asset can be bought or sold without moving the price.' },
  { t: 'Lot', d: 'The size of a trade. One standard lot is 100,000 units of the base currency.' },
  { t: 'Major pair', d: 'A pair that includes the US dollar and another large currency, such as EUR/USD or USD/JPY.' },
  { t: 'Margin', d: 'The deposit your broker holds while a leveraged trade is open.' },
  { t: 'Margin call', d: 'A warning that your equity is too low to keep your trades open safely.' },
  { t: 'Market order', d: 'An order to trade immediately at the current price.' },
  { t: 'Pip', d: 'The standard unit of price movement: 0.0001 for most pairs, 0.01 for yen pairs.' },
  { t: 'Quote currency', d: 'The second currency in a pair. Profits and losses are measured in it.' },
  { t: 'Risk to reward', d: 'The distance to your target compared with the distance to your stop loss. 1:2 means you aim to win twice what you risk.' },
  { t: 'Slippage', d: 'The difference between the price you expected and the price you got, common in fast markets.' },
  { t: 'Spread', d: 'The difference between the bid and the ask. It is a cost of every trade.' },
  { t: 'Stop loss', d: 'An order that closes a trade at a set loss to limit the damage.' },
  { t: 'Stop out', d: 'The level at which a broker closes your trades automatically because margin is too low.' },
  { t: 'Support and resistance', d: 'Price levels where the market has previously stopped falling (support) or rising (resistance).' },
  { t: 'Swap', d: 'A small fee or credit for holding a position overnight, based on the interest rates of the two currencies.' },
  { t: 'Take profit', d: 'An order that closes a trade at a set profit.' },
  { t: 'Technical analysis', d: 'Judging price from charts and past price behaviour.' },
  { t: 'Trend', d: 'The general direction of price: up, down or sideways.' },
  { t: 'Volatility', d: 'How much and how fast price moves. High volatility means bigger swings and bigger risk.' },
  { t: 'Win rate', d: 'The percentage of your trades that make a profit. It means little without the risk to reward ratio.' },
];

export interface Market { name: string; what: string; hours: string; risk: string }
export const MARKETS: Market[] = [
  { name: 'Forex', what: 'Currencies traded in pairs, such as EUR/USD. The most traded market in the world.', hours: 'Monday to Friday, around the clock', risk: 'Leverage and sudden moves on news' },
  { name: 'Crypto', what: 'Digital assets such as Bitcoin and Ethereum. Prices are set by trading across many exchanges.', hours: 'Every day, all day', risk: 'Very large swings and thin protection if an exchange fails' },
  { name: 'Indices', what: 'Baskets of company shares, such as the S&P 500, that show how a whole market is doing.', hours: 'Follows the stock exchange of each country', risk: 'Gaps at the open and market-wide sell-offs' },
  { name: 'Commodities', what: 'Raw materials such as gold and oil. Gold is often watched when investors want safety.', hours: 'Most are traded nearly 24 hours on weekdays', risk: 'Supply shocks, politics and the US dollar' },
];

export const FAQ: { q: string; a: string }[] = [
  { q: 'Is trading the same as gambling?', a: 'Not by definition, but many people treat it that way. Without a tested plan, fixed risk per trade and a stop loss, the result is close to chance, and the costs make it worse. Most retail traders lose money.' },
  { q: 'How much money do I need to start?', a: 'Start on a demo account, which costs nothing. When you move to real money, use only money you can afford to lose, and size every trade so that a loss is a small part of the account.' },
  { q: 'What is the danger of leverage?', a: 'Leverage makes small price moves matter a lot. A trade that is too large for your account can lose most of the deposit in minutes. Use the margin and position size calculators before you trade.' },
  { q: 'Can I lose more than I deposit?', a: 'It depends on your broker and the country you live in. Some brokers offer negative balance protection and some do not. Read your broker\'s terms before you deposit.' },
  { q: 'Do you promise profits or give guaranteed signals?', a: 'No. Nobody can guarantee profit in trading, and we do not. What we share is education and analysis, and it is never personal financial advice.' },
  { q: 'How do I become a client?', a: 'Contact us through the channels on this page. An administrator will reply and, if approved, create your account and send your login details. There is no public sign-up.' },
  { q: 'Do you ever ask for my bank password or card PIN?', a: 'Never. Anyone who asks you for these is not us. Do not share them with anyone.' },
  { q: 'Where do your prices come from?', a: 'Crypto prices come from CoinGecko and refresh every minute. Currency rates are the daily reference rates published by the European Central Bank. They are for information and are not live trading prices.' },
];

export const CHECKLIST: string[] = [
  'I know the market is open and I have checked for major news today.',
  'I can explain in one sentence why I am taking this trade.',
  'My stop loss is placed where the idea is wrong, not where it is comfortable.',
  'The most I can lose is one to two percent of my account.',
  'The reward is at least twice the risk.',
  'I have calculated my lot size and not guessed it.',
  'I am not trading to win back an earlier loss.',
  'I will not move my stop loss further away once I enter.',
];
// yk-eof
