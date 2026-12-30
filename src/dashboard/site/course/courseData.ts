export interface CLesson { id: string; title: string; mins: number; body: string[]; key: string }
export interface Quiz { q: string; o: string[]; a: number; why: string }
export interface CModule { id: string; title: string; blurb: string; lessons: CLesson[]; quiz: Quiz[] }

/** The full Forex course. Education only: nothing here is advice or a promise of profit. */
export const COURSE: CModule[] = [
  { id: 'm1', title: 'Foundations', blurb: 'What the market is, how a pair is quoted and what trading really costs.', lessons: [
    { id: 'm1l1', title: 'What forex is and who trades it', mins: 5, key: 'Forex is currencies traded in pairs, mostly by businesses, banks and funds. Retail traders are a small part.', body: [
      'The foreign exchange market is where one currency is swapped for another. A company that imports goods must pay in the seller\'s currency. A bank adjusts its reserves. A fund moves money between countries. Most of the volume comes from these needs, and from large institutions, not from individual traders.',
      'There is no central exchange. Banks, brokers and liquidity providers trade with each other electronically, which is why the market runs around the clock from Monday morning in Asia to Friday evening in New York.',
      'As a retail trader you do not receive physical currency. You open a contract with a broker that follows the price of a pair, and you make or lose the difference when you close it. This is speculation, and speculation carries a real chance of losing money.',
      'A fair starting attitude is that trading is a skill you practise for a long time, like any demanding profession, and that protecting your money matters more than any single trade.' ] },
    { id: 'm1l2', title: 'Pairs, quotes and sessions', mins: 6, key: 'In EUR/USD the euro is the base. The price is how many dollars one euro costs.', body: [
      'Currencies are always quoted in pairs. In EUR/USD the first currency, the euro, is the base and the second, the dollar, is the quote. A price of 1.1000 means one euro costs 1.10 dollars. Buying the pair means you expect the base to strengthen against the quote.',
      'Pairs fall into groups. The majors all include the US dollar, such as EUR/USD, GBP/USD and USD/JPY. Minors are major currencies against each other, such as EUR/GBP. Exotics pair a major with a smaller economy\'s currency and usually have wider costs and sharper moves.',
      'Activity follows the clock. The Sydney and Tokyo sessions are quieter for most pairs. London is the busiest for euro and pound pairs. New York adds the most volume for dollar pairs, and the overlap of London and New York is often the most active window of the day.',
      'Pick a small number of pairs and learn how they behave. Knowing two pairs well beats watching thirty without understanding any of them.' ] },
    { id: 'm1l3', title: 'Brokers, spreads and trading costs', mins: 6, key: 'Every trade starts slightly behind because of the spread. Costs add up over many trades.', body: [
      'Every quote has two prices. You buy at the ask and sell at the bid, and the difference is the spread. If you open a trade and close it straight away you lose the spread. That is the broker\'s basic charge on many accounts.',
      'Some accounts show a tighter spread and add a commission per lot instead. Neither is automatically cheaper. Compare the total cost for the pairs you actually trade, at the hours you trade them. Spreads widen at rollover and around major news.',
      'If you hold a position overnight you may pay or earn a swap, a small interest adjustment based on the difference between the two currencies\' interest rates. Check the swap before holding a position for days.',
      'Costs matter most for short-term trading. A strategy that earns three pips per trade is not workable if the spread and commission take two of them. Always include costs when you judge a method.' ] },
  ], quiz: [
    { q: 'In the pair GBP/USD, which currency is the base?', o: ['The US dollar', 'The British pound', 'Neither', 'Both'], a: 1, why: 'The first currency in the pair is the base. The price tells you how much of the quote currency one unit of the base costs.' },
    { q: 'What is the spread?', o: ['The difference between the bid and the ask', 'The profit on a winning trade', 'The size of one lot', 'The broker\'s opening hours'], a: 0, why: 'The spread is the gap between the price you can sell at and the price you can buy at. It is a cost on every trade.' },
    { q: 'Which window is often the most active of the trading day?', o: ['After New York closes', 'The Sydney open', 'The overlap of London and New York', 'Sunday evening'], a: 2, why: 'Both London and New York are open during the overlap, so volume is usually highest.' },
    { q: 'What does a retail trader actually receive when buying a pair through a broker?', o: ['Physical currency', 'A contract that follows the price', 'Shares in a bank', 'A guaranteed return'], a: 1, why: 'You hold a contract with the broker that tracks the price, not the currency itself, and nothing is guaranteed.' },
  ] },

  { id: 'm2', title: 'Reading price and size', blurb: 'Pips, lots, leverage, margin and the orders you use to enter and exit.', lessons: [
    { id: 'm2l1', title: 'Pips, lots and what a move is worth', mins: 6, key: 'A pip is the usual price step. Lot size decides how much each pip is worth to you.', body: [
      'A pip is the standard unit of price movement. For most pairs it is the fourth decimal place, 0.0001. For pairs with the Japanese yen it is the second decimal place, 0.01. Many brokers show a fifth digit, a fraction of a pip called a pipette.',
      'Trade size is measured in lots. One standard lot is 100,000 units of the base currency, a mini lot is 10,000 and a micro lot is 1,000. On EUR/USD, one pip on one standard lot is worth about 10 US dollars, on a mini lot about 1 dollar and on a micro lot about 10 cents.',
      'Before you click, work out what a stop loss of a given number of pips would cost on your lot size. If the loss would be more than you planned to risk, the lot size is too big. The Tools page has a calculator for this.',
      'Think in money at risk, not in how exciting the position looks.' ] },
    { id: 'm2l2', title: 'Leverage and margin', mins: 6, key: 'Leverage magnifies gains and losses equally. Margin is the deposit that keeps a position open.', body: [
      'Leverage lets you control a position larger than your deposit. With 1:100 leverage, 1,000 dollars of margin can control 100,000 dollars. The money you put up is called margin, and it is held while the position is open.',
      'Leverage does not change the price. It changes how much a price move affects your balance. A one percent move against a fully leveraged position can be a very large share of your account.',
      'If losses reduce your equity until it cannot support the open positions, the broker issues a margin call and may close trades automatically at a stop-out level. This is how accounts are wiped out quickly.',
      'Most beginners are better off using far less leverage than the maximum offered. The maximum is a limit, not a target.' ] },
    { id: 'm2l3', title: 'Order types and execution', mins: 5, key: 'Use pending orders to plan entries, and always know where your stop loss is before you enter.', body: [
      'A market order buys or sells immediately at the best available price. A pending order waits until price reaches a level you chose. A buy limit sits below the market and a sell limit above it. A buy stop sits above the market and a sell stop below it, and is often used to join a breakout.',
      'A stop loss closes a trade at a loss you accepted in advance. A take profit closes it at a target. A trailing stop follows price as it moves in your favour. Decide the stop loss before you enter, not after the trade moves against you.',
      'Execution is not always exact. Slippage is the difference between the price you asked for and the price you got, and it happens most in fast markets and around news. Gaps over the weekend can also jump past a stop.',
      'Plan for the worst fill, not the best one, and size positions so a bad fill does not hurt your account.' ] },
  ], quiz: [
    { q: 'On most pairs, how big is one pip?', o: ['0.1', '0.01', '0.0001', '0.000001'], a: 2, why: 'For most pairs a pip is the fourth decimal place. For yen pairs it is the second.' },
    { q: 'What does higher leverage do?', o: ['Makes the price move less', 'Magnifies both gains and losses', 'Removes the need for a stop loss', 'Lowers the spread'], a: 1, why: 'Leverage changes the size of the position your money controls, so profits and losses are both larger.' },
    { q: 'What is slippage?', o: ['A broker fee', 'The difference between the requested price and the executed price', 'A type of chart', 'A trading session'], a: 1, why: 'In fast markets your order may be filled at a worse price than you asked for.' },
    { q: 'A buy stop order is placed...', o: ['Below the current price', 'At the current price only', 'Above the current price', 'Only on Fridays'], a: 2, why: 'A buy stop triggers when price rises to a level above the market, which is how many breakout trades are entered.' },
  ] },

  { id: 'm3', title: 'Risk management', blurb: 'The part that keeps you in the game: how much to risk and how to size every trade.', lessons: [
    { id: 'm3l1', title: 'Risk per trade and position sizing', mins: 7, key: 'Decide the money you can lose first, then let the stop distance set the lot size.', body: [
      'Professional traders decide how much they are willing to lose before they decide how much they hope to win. A common guideline is to risk no more than one to two percent of the account on a single trade.',
      'Position sizing turns that rule into a lot size. Take the amount you will risk, divide by the stop loss distance in pips multiplied by the value of one pip per lot, and you have the size. If you risk 20 dollars with a 20 pip stop on a pair worth about 10 dollars a pip per lot, the size is 0.1 lot.',
      'Using the same percentage each time means losing streaks do not destroy you. Ten losses in a row at one percent costs roughly ten percent of the account, which is painful but recoverable.',
      'Never increase size to win back a loss. That is how a bad day becomes a blown account.' ] },
    { id: 'm3l2', title: 'Stop loss, take profit and risk to reward', mins: 6, key: 'Place the stop where your idea is proven wrong, not where the loss feels comfortable.', body: [
      'A good stop loss sits at a level that proves your trade idea wrong, such as beyond a recent swing high or low. A stop placed too close is hit by normal noise. A stop placed too far means you must trade a smaller size.',
      'Risk to reward compares what you risk with what you aim to gain. Risking 20 pips to aim for 40 is a ratio of one to two. With that ratio you can lose more often than you win and still not lose money overall, provided your costs are covered.',
      'Targets should come from the chart, such as the next level where price has reacted before, not from a number you wish for. If the target is too close to give a reasonable ratio, skip the trade.',
      'Moving a stop further away after entry is breaking your own plan. If you adjust a stop, only move it to reduce risk.' ] },
    { id: 'm3l3', title: 'Drawdown, expectancy and win rate', mins: 7, key: 'A high win rate alone says nothing. What matters is the average result of a trade.', body: [
      'Drawdown is the fall from an account\'s high point to a later low. Losses hurt more than they look. A 50 percent loss needs a 100 percent gain to recover, which is why protecting the account comes before growing it.',
      'Expectancy is the average amount you expect to make per trade. Multiply your win rate by your average win, subtract your loss rate multiplied by your average loss. A method that wins 40 percent of the time with average wins twice the size of average losses has positive expectancy before costs.',
      'A high win rate can still lose money if the few losses are large. A low win rate can be profitable if the wins are large. Judge a method by expectancy over many trades, not by a good week.',
      'Set a daily or weekly loss limit. When you reach it, stop. The market will be there tomorrow, your capital may not be.' ] },
  ], quiz: [
    { q: 'A common guideline for risk on a single trade is...', o: ['About 1 to 2 percent of the account', '25 percent of the account', 'Whatever feels lucky', 'All of the account'], a: 0, why: 'Small, fixed risk per trade keeps a losing streak survivable.' },
    { q: 'You lose 50 percent of an account. What gain is needed to get back to the start?', o: ['50 percent', '75 percent', '100 percent', '150 percent'], a: 2, why: 'Half of the money left must be doubled, so the gain needed is 100 percent.' },
    { q: 'Where should a stop loss usually go?', o: ['Wherever the loss feels small', 'At a level that proves the idea wrong', 'Exactly at the entry', 'It should be removed once in profit'], a: 1, why: 'The stop belongs where the reason for the trade is no longer valid.' },
    { q: 'A method wins 40 percent of trades and the average win is twice the average loss. Before costs it is...', o: ['Certain to lose', 'Break-even at best', 'Positive expectancy', 'Illegal'], a: 2, why: '0.4 x 2 = 0.8 gained for each 0.6 lost on average, so expectancy is positive before costs.' },
  ] },

  { id: 'm4', title: 'Technical analysis', blurb: 'Reading charts: candles, levels, trends and indicators, and what they cannot do.', lessons: [
    { id: 'm4l1', title: 'Charts, candlesticks and timeframes', mins: 6, key: 'A candle shows open, high, low and close. Higher timeframes show the bigger picture.', body: [
      'A candlestick shows four prices for a period: open, high, low and close. The body is the range between open and close, and the thin lines, called wicks, show the extremes. A long wick means price went there and was pushed back.',
      'Timeframes change what you see. A daily candle covers a whole day, a 15 minute candle covers a quarter of an hour. Start with a higher timeframe such as the four hour or daily chart to see the main direction, then move down to time your entry.',
      'Single candle patterns, such as a long rejection wick at a known level, can add information. They are clues, not guarantees, and they mean more at an important level than in the middle of nowhere.',
      'Keep charts clean. A chart covered in lines and indicators is harder to read, not easier.' ] },
    { id: 'm4l2', title: 'Support, resistance and trend', mins: 7, key: 'Price tends to react at levels it has reacted at before. Trade with the trend when you can.', body: [
      'Support is a price area where buyers have stepped in before. Resistance is where sellers have. They are zones, not exact lines, and when a level breaks it can turn from one into the other.',
      'A trend is a series of higher highs and higher lows (uptrend) or lower highs and lower lows (downtrend). A range is price moving sideways between support and resistance. Identify which one you are in before choosing a method.',
      'Trading in the direction of the higher timeframe trend gives you the odds slightly more on your side, but pullbacks can be deep. Enter after a pullback to a level, not in the middle of a long move.',
      'Every level fails sometimes. That is why a stop loss goes beyond the level, and why the position size is small enough to accept the failure.' ] },
    { id: 'm4l3', title: 'Indicators and their limits', mins: 6, key: 'Indicators summarise past price. They help you read it but they do not predict it.', body: [
      'An indicator is a calculation on past price or volume. A moving average smooths price to show direction. The relative strength index, RSI, compares recent gains and losses on a scale of 0 to 100 and is often used to spot stretched moves.',
      'Because they are built from past data, indicators lag. An RSI above 70 does not mean price must fall. In a strong trend it can stay high for a long time. Use indicators as context together with price and levels.',
      'More indicators do not make a better system. Many of them show the same information in different ways. Choose one or two, learn exactly how they behave, and test them.',
      'If a method only works when you add one more indicator after each loss, the method is not the problem to fix, your expectations are.' ] },
  ], quiz: [
    { q: 'What does a long wick on a candle show?', o: ['Price went there and was rejected', 'The broker is closed', 'Volume is zero', 'A guaranteed reversal'], a: 0, why: 'A long wick shows price reached an extreme and was pushed back, which is information, not a promise.' },
    { q: 'An uptrend is made of...', o: ['Lower highs and lower lows', 'Higher highs and higher lows', 'Flat price only', 'Equal candles'], a: 1, why: 'Rising swing highs and rising swing lows define an uptrend.' },
    { q: 'Why do indicators lag?', o: ['They are built from past price', 'They are always wrong', 'They only work on Monday', 'They ignore price'], a: 0, why: 'Indicators calculate from past data, so they describe what happened more than they predict.' },
    { q: 'An RSI above 70 means...', o: ['Price must fall now', 'Price may be stretched but can stay high in a strong trend', 'You must sell', 'The broker will close the trade'], a: 1, why: 'It is context, not a signal on its own.' },
  ] },

  { id: 'm5', title: 'Fundamental analysis', blurb: 'Why currencies move: central banks, data releases and the mood of the market.', lessons: [
    { id: 'm5l1', title: 'Central banks and interest rates', mins: 6, key: 'Higher expected interest rates tend to support a currency. The expectation matters more than the move.', body: [
      'Each major currency has a central bank, such as the Federal Reserve for the dollar, the European Central Bank for the euro and the Bank of England for the pound. They set short term interest rates and guide expectations about the future.',
      'All else equal, higher interest rates attract capital and support a currency, and lower rates can weigh on it. But markets look ahead. A rate rise that was fully expected may do little, while a surprise in tone or guidance can move price sharply.',
      'Read the statement, the press conference and the published meeting minutes. The wording about inflation, jobs and future decisions is often what moves the market.',
      'The economic calendar on the Market page of the dashboard lists scheduled central bank events so they never surprise you.' ] },
    { id: 'm5l2', title: 'Economic data and news', mins: 6, key: 'Price reacts to the difference between the result and the forecast, not the result alone.', body: [
      'Regular reports describe the economy: inflation, employment, growth, retail sales, manufacturing surveys. Each has a forecast, a previous value and a result. The surprise, the difference between result and forecast, is what usually moves price.',
      'High-impact releases such as US non-farm payrolls and inflation can move pairs by many pips in seconds. Spreads widen and slippage rises. Many traders avoid holding trades through them, or reduce size.',
      'Do not try to out-guess the number. If you trade the news, plan the reaction: where the stop goes, how big the size is, and what you do if price whipsaws both ways.',
      'Check the calendar every morning. Knowing when the market is likely to be disturbed is a form of risk management.' ] },
    { id: 'm5l3', title: 'Inflation, growth and risk sentiment', mins: 6, key: 'Currencies also move with the global mood: money flows toward safety in fear and toward yield in calm.', body: [
      'Inflation matters because central banks react to it. Persistently high inflation can lead to higher rates, which can support a currency, while weak growth can push the other way. The mix changes over time, so the same data can matter differently in different years.',
      'Risk sentiment describes the market\'s appetite for risk. In fearful times money tends to move toward perceived safe havens such as the US dollar, the Japanese yen, the Swiss franc and gold. In calmer times investors may favour higher yielding or commodity-linked currencies.',
      'Commodity prices affect some currencies. Oil can influence the Canadian dollar and the Norwegian krone, and metals can influence the Australian dollar.',
      'You do not need to master all of this. Know the main driver of the pairs you trade, and check that your chart idea does not fight a major event.' ] },
  ], quiz: [
    { q: 'What usually moves price most after a data release?', o: ['The result alone', 'The surprise versus the forecast', 'The colour of the chart', 'The weekday'], a: 1, why: 'Markets already price in the forecast, so the difference to it creates the move.' },
    { q: 'Which central bank sets rates for the US dollar?', o: ['The Bank of England', 'The European Central Bank', 'The Federal Reserve', 'The Bank of Japan'], a: 2, why: 'The Federal Reserve is the US central bank.' },
    { q: 'In a fearful market, money often moves toward...', o: ['Perceived safe havens such as the yen and the dollar', 'The riskiest currencies', 'Nothing at all', 'Only exotic pairs'], a: 0, why: 'Safe-haven currencies tend to be bought when risk appetite falls.' },
    { q: 'Why do many traders reduce size around high-impact news?', o: ['Spreads widen and slippage rises', 'Brokers forbid trading', 'Charts stop working', 'It is a legal rule'], a: 0, why: 'Volatility around releases increases costs and the chance of a bad fill.' },
  ] },

  { id: 'm6', title: 'Strategy and your plan', blurb: 'Common approaches, how to write a trading plan and how to test it before real money.', lessons: [
    { id: 'm6l1', title: 'Trend, range and breakout approaches', mins: 7, key: 'Match the method to the market condition. No method works in every condition.', body: [
      'Trend following looks for a clear direction and enters on pullbacks, aiming to stay in while the trend lasts. Range trading buys near support and sells near resistance while price is sideways. Breakout trading enters when price leaves a range with momentum.',
      'Each has a typical weakness. Trend methods give back profit when price turns or chops. Range methods are hurt when price finally breaks out. Breakout methods suffer false breaks that quickly reverse.',
      'Choose one approach and learn its behaviour on a few pairs. Switching method after every loss means you never collect enough trades to know whether it works.',
      'Timeframe matters too. Scalping on minute charts demands fast decisions and low costs. Swing trading on four hour and daily charts needs patience and wider stops with smaller size.' ] },
    { id: 'm6l2', title: 'Writing a trading plan', mins: 6, key: 'A plan is a written set of rules you decide while calm and follow while stressed.', body: [
      'A trading plan answers the questions you cannot answer well in the heat of a trade. Which pairs and hours do you trade? What setup do you need before entering? Where does the stop go and how is the size set? When do you take profit? When do you stop for the day?',
      'Write the rules in plain sentences and a checklist you can tick before every trade. If a setup does not tick every box, you do not enter.',
      'Include risk limits: maximum percent per trade, maximum open risk, a daily loss limit, and a weekly limit after which you review instead of trade.',
      'The Daily Setup Center in the client dashboard is built for exactly this, with a checklist, risk check and a record of what you decided.' ] },
    { id: 'm6l3', title: 'Backtesting and demo trading', mins: 6, key: 'Test on past data and on a demo account before risking money. Treat demo trades as real.', body: [
      'Backtesting means applying your rules to past charts and recording every result honestly. Do at least a few dozen trades, include spreads, and do not skip the ugly ones. A method that looks good only when you pick the best examples is not a method.',
      'A demo account trades in real time with virtual money. It tests that you can follow your plan live and that you understand the platform. The weakness of demo is that there is no fear, so results can look better than real trading.',
      'Move to a small live account only after your demo and test results are consistently acceptable over a meaningful number of trades, and with money you can afford to lose.',
      'Keep a record of tests, and change only one thing at a time so you know what made the difference.' ] },
  ], quiz: [
    { q: 'What is the usual weakness of breakout trading?', o: ['False breaks that reverse', 'It never works', 'It needs no stop loss', 'It only works in ranges'], a: 0, why: 'Price sometimes pokes out of a range and comes back, trapping breakout entries.' },
    { q: 'Why write a trading plan?', o: ['To decide rules while calm and follow them under stress', 'To impress friends', 'To avoid using stop losses', 'It is required by law'], a: 0, why: 'Rules written in advance protect you from emotional decisions.' },
    { q: 'What is a weakness of demo trading?', o: ['It uses real money', 'There is no real fear, so behaviour can differ', 'It has no charts', 'Prices are wrong'], a: 1, why: 'Without real money at stake, emotions are different, and so can the results be.' },
    { q: 'When testing a method you should...', o: ['Skip losing trades', 'Include costs and record every trade honestly', 'Test only the best week', 'Change five things at once'], a: 1, why: 'Honest, complete records are the only way to judge a method.' },
  ] },

  { id: 'm7', title: 'Trading psychology', blurb: 'Discipline, emotions and the habits that decide whether a good plan survives real money.', lessons: [
    { id: 'm7l1', title: 'Discipline, fear and greed', mins: 6, key: 'Most losing habits are emotional, not technical. Rules protect you from yourself.', body: [
      'Many traders know what to do and still do not do it. Fear makes you close a good trade too early or skip a valid setup. Greed makes you widen a target, add to a loser or take too much size.',
      'The cure is not to feel nothing. It is to have rules that decide for you, and to trade a size small enough that a loss does not hurt your sleep. If a single trade makes your heart race, the size is too big.',
      'Treat each trade as one of many. A series of trades with positive expectancy can include several losses in a row. A single outcome says very little.',
      'Look after the basics: sleep, food and breaks. Tired traders break their own rules.' ] },
    { id: 'm7l2', title: 'Keeping a trading journal', mins: 5, key: 'What you do not record, you repeat. A journal turns experience into improvement.', body: [
      'A journal records every trade: date, pair, direction, entry, stop, target, size, result, the reason for entering and a screenshot of the chart. Also note how you felt and whether you followed your plan.',
      'Review weekly. Look for patterns: which setups work, which hours or pairs lose money, how often you break your rules and what that costs. The numbers often contradict what you assumed.',
      'Separate two questions: was the result good, and was the decision good? You can follow your plan and lose, and break it and win. Reward the process, not the outcome.',
      'The Trade Journal in the client dashboard keeps these records in one place.' ] },
    { id: 'm7l3', title: 'Overtrading and revenge trading', mins: 5, key: 'After a loss the urge to win it back is the most dangerous moment. Step away.', body: [
      'Overtrading means taking trades that do not meet your plan, or too many of them, usually out of boredom or excitement. More trades mean more costs and more chances to make mistakes.',
      'Revenge trading is entering quickly after a loss to get the money back. It usually means bigger size, worse setups and a bigger loss. It is among the most common causes of blown accounts.',
      'Set practical barriers: a maximum number of trades a day, a daily loss limit, and a rule that after two losses in a row you close the platform for the day.',
      'Having no trade is also a position. Waiting for a clear setup is part of the work.' ] },
  ], quiz: [
    { q: 'If one trade makes your heart race, what is probably wrong?', o: ['The position size is too big', 'The chart is broken', 'Nothing', 'You need more leverage'], a: 0, why: 'Strong emotion is a sign you are risking more than you are comfortable with.' },
    { q: 'What is revenge trading?', o: ['Trading in a demo', 'Entering quickly after a loss to win it back', 'Following a trend', 'Using a trailing stop'], a: 1, why: 'It is emotional, usually oversized, and often makes the loss worse.' },
    { q: 'What should a journal entry include?', o: ['Only the profit', 'Entry, stop, target, size, result, reason and how you followed the plan', 'Only screenshots', 'Nothing about emotions'], a: 1, why: 'A full record lets you find patterns in both the numbers and your behaviour.' },
    { q: 'A good decision always...', o: ['Wins money', 'Follows a plan with positive expectancy, whatever the single outcome', 'Beats the market that day', 'Uses maximum leverage'], a: 1, why: 'A good process can still produce a loss on any single trade.' },
  ] },

  { id: 'm8', title: 'Going live safely', blurb: 'Choosing a broker, avoiding scams, starting small and building a routine you can keep.', lessons: [
    { id: 'm8l1', title: 'Choosing a broker and spotting scams', mins: 7, key: 'Check the regulator\'s own register. Nobody can guarantee profit, and anyone who does is a warning sign.', body: [
      'Choose a broker that is regulated by a recognised authority and check the licence number on the regulator\'s own website, not only on the broker\'s page. Look at how client funds are held, what the withdrawal process is and read independent reviews with care.',
      'Warning signs of a scam: guaranteed or very high returns, pressure to deposit quickly, someone you have never met who offers to trade your money, signal sellers who show only wins, and withdrawals that are suddenly "taxed" or blocked.',
      'Never share your login or investor password with a stranger, and be wary of social media accounts showing luxury lifestyles tied to a trading offer. If an offer sounds too good to be true, it is.',
      'We do not ask for bank passwords or card PINs, and neither should anyone offering you trading help.' ] },
    { id: 'm8l2', title: 'Starting small and building up', mins: 5, key: 'Begin with an amount you can afford to lose and the smallest size. Grow only after consistent results.', body: [
      'Use only money you can afford to lose and that is not needed for rent, school fees or food. Start with the smallest lot size, even if your account could handle more.',
      'For the first months your goal is not profit. It is to follow your plan, keep risk small and collect honest data. Consistent behaviour is the skill to prove first.',
      'Increase size only after a meaningful sample of trades shows steady results, and then in small steps. Avoid depositing more money to chase a recovery.',
      'Withdraw some profit now and then. Money in your bank is safer than money on a trading platform.' ] },
    { id: 'm8l3', title: 'Your routine and what to learn next', mins: 5, key: 'A short daily routine and a weekly review beat bursts of effort.', body: [
      'A simple routine: check the economic calendar, mark key levels on your pairs, decide whether conditions fit your plan, trade only valid setups, then record the results. End the session at the time you decided.',
      'Once a week review the journal. Once a month review the plan. Change rules only on evidence from many trades, not after one bad day.',
      'Keep learning in a structured way: revisit lessons, read how central banks communicate, and study your own journal. The Tools page has the calculators you need for size and risk.',
      'Trading can be a rewarding skill but it is not a way to get rich quickly. Treat it with patience, respect the risk, and look after the rest of your life as well.' ] },
  ], quiz: [
    { q: 'Where should you verify a broker\'s licence?', o: ['Only on the broker\'s own page', 'On the regulator\'s official register', 'In a comment on social media', 'From a friend\'s message'], a: 1, why: 'The regulator\'s own register is the reliable source.' },
    { q: 'Which is a clear warning sign of a scam?', o: ['A written risk warning', 'Guaranteed returns', 'A demo account', 'A published spread table'], a: 1, why: 'Nobody can guarantee profit in trading.' },
    { q: 'What should your first months of live trading focus on?', o: ['Maximum profit', 'Following your plan with small risk', 'Doubling the account', 'Copying strangers'], a: 1, why: 'Consistent, rule-following behaviour is what must be proven first.' },
    { q: 'How often should you review your journal?', o: ['Never', 'Weekly', 'Once a year', 'Only after a big win'], a: 1, why: 'A regular review turns records into improvement.' },
  ] },
];

export const ALL_LESSONS: (CLesson & { m: string })[] = COURSE.flatMap((m) => m.lessons.map((l) => ({ ...l, m: m.id })));
// yk-eof
