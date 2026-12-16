import {
  AudioLines, Banknote, Barcode, Briefcase, CalendarCheck, CalendarClock, CalendarDays, CalendarPlus, CalendarRange, Calculator, Clock, Coins, Contact,
  Dices, Divide, Fuel, Globe, Hash, HeartPulse, Hourglass, Landmark, Maximize, Monitor, Music, Palette, PiggyBank, Percent, Pi, Radical, Receipt,
  ScanLine, Scale, Shuffle, Sigma, Timer, TimerReset, TrendingUp, User, Users, Wallet, Waves, Zap, Flame, Footprints, Ruler, Variable, Superscript, Gauge, Languages, ListOrdered,
} from 'lucide-react';
import type { ToolMeta } from '../../types/tool';
import { maker } from './helpers';

const { t, c, e } = maker('utilities');

export const UTIL_META: ToolMeta[] = [
  // Money
  c('compound-interest', TrendingUp, 'Compound Interest', 'Grow a balance with regular deposits and any compounding', ['interest', 'investing', 'savings', 'growth']),
  c('simple-interest', Percent, 'Simple Interest', 'Interest on a principal over time, without compounding', ['interest', 'principal']),
  c('cagr-calculator', TrendingUp, 'CAGR Calculator', 'Compound annual growth rate between two values', ['cagr', 'growth', 'return']),
  c('loan-calculator', Landmark, 'Loan Calculator', 'Monthly payment, total interest and yearly breakdown', ['loan', 'payment', 'amortization']),
  c('emi-calculator', Landmark, 'EMI Calculator', 'Equated monthly instalment for a loan', ['emi', 'instalment', 'loan']),
  c('mortgage-calculator', Landmark, 'Mortgage Calculator', 'Payments for monthly, bi-weekly and accelerated schedules, Canadian or US compounding', ['mortgage', 'home', 'canada', 'amortization']),
  c('sip-calculator', PiggyBank, 'SIP Calculator', 'Future value of a monthly investment plan', ['sip', 'mutual fund', 'monthly investment']),
  c('inflation-calculator', Coins, 'Inflation Calculator', 'What costs and buying power look like after years of inflation', ['inflation', 'purchasing power']),
  c('savings-goal', PiggyBank, 'Savings Goal Calculator', 'The monthly saving needed to reach a target', ['savings', 'goal', 'target']),
  c('rule-of-72', Percent, 'Rule of 72', 'Years to double your money at a given rate', ['double', 'rule of 72']),
  c('roi-calculator', TrendingUp, 'ROI Calculator', 'Return on investment, and the annualized rate', ['roi', 'return', 'investment']),
  c('unit-price', Scale, 'Unit Price Comparison', 'Find the cheapest option per unit', ['unit price', 'compare', 'best value', 'grocery']),
  c('sales-tax', Receipt, 'VAT / GST / Sales Tax', 'Add tax to a price or take it out of a total', ['vat', 'gst', 'hst', 'sales tax']),
  c('tip-calculator', Banknote, 'Tip Calculator', 'Tip and per-person share of a bill', ['tip', 'gratuity', 'restaurant']),
  c('split-bill', Users, 'Split Bill Calculator', 'Divide a bill by shares, with tip', ['split', 'bill', 'share', 'group']),
  c('hourly-annual', Wallet, 'Hourly ↔ Annual Salary', 'Convert between hourly pay and yearly salary', ['salary', 'hourly', 'wage', 'income']),
  c('freelance-rate', Briefcase, 'Freelance Rate Calculator', 'The hourly rate you need to hit an income goal', ['freelance', 'rate', 'contractor']),
  c('fuel-cost', Fuel, 'Fuel Cost Calculator', 'What a trip costs in fuel', ['fuel', 'gas', 'trip', 'mpg']),
  c('electricity-cost', Zap, 'Electricity Cost Calculator', 'Running cost of an appliance', ['electricity', 'kwh', 'power', 'appliance']),

  // Math
  c('percentage-calculator', Percent, 'Percentage Calculator', 'Percent of a number, share, increase and decrease', ['percent', '%']),
  c('percentage-change', Percent, 'Percentage Change', 'Percent increase or decrease between two numbers', ['percent change', 'increase', 'decrease']),
  c('ratio-calculator', Divide, 'Ratio Calculator', 'Simplify and scale a ratio', ['ratio', 'simplify']),
  c('proportion-calculator', Divide, 'Proportion Calculator', 'Solve A : B = C : D for the missing value', ['proportion', 'cross multiply']),
  c('average-calculator', Sigma, 'Average Calculator', 'Mean, median, mode, range and sum', ['average', 'mean', 'median', 'mode']),
  c('weighted-average', Sigma, 'Weighted Average', 'Average with a weight for each value, as for grades', ['weighted', 'grade', 'gpa']),
  c('prime-checker', Hash, 'Prime Number Checker', 'Test a number, factor it, find the next prime', ['prime', 'factor', 'composite']),
  c('gcd-lcm', Hash, 'GCD & LCM Calculator', 'Greatest common divisor and least common multiple', ['gcd', 'lcm', 'hcf', 'divisor']),
  c('factorial-calculator', Variable, 'Factorial Calculator', 'Exact factorials up to 2000!', ['factorial', 'n!']),
  c('exponent-root', Superscript, 'Exponent & Root Calculator', 'Powers, square roots, cube roots and n-th roots', ['power', 'root', 'sqrt', 'exponent']),
  c('logarithm-calculator', Radical, 'Logarithm Calculator', 'Log of any base, plus ln, log10 and log2', ['log', 'ln', 'logarithm']),
  c('modulo-calculator', Divide, 'Modulo Calculator', 'Remainder, quotient and modular exponentiation', ['mod', 'remainder', 'modulus']),
  c('quadratic-solver', Pi, 'Quadratic Equation Solver', 'Roots, discriminant and vertex of ax² + bx + c', ['quadratic', 'roots', 'parabola']),
  c('fraction-calculator', Divide, 'Fraction Calculator', 'Add, subtract, multiply and divide fractions and mixed numbers', ['fraction', 'mixed number']),
  t('scientific-calculator', Calculator, 'Scientific Calculator', 'Type expressions with trig, logs, powers and factorials', ['calculator', 'trig', 'sin', 'cos']),
  c('aspect-ratio', Maximize, 'Aspect Ratio Calculator', 'Simplify a ratio and resize while keeping it', ['aspect', '16:9', 'resize']),
  c('resolution-calculator', Monitor, 'Resolution Calculator', 'Pixel density, megapixels and physical size of a screen', ['ppi', 'resolution', 'screen', 'dpi']),
  c('speed-converter', Gauge, 'Speed Converter', 'km/h, mph, m/s, knots and more', ['speed', 'velocity', 'mph', 'kmh']),
  c('area-converter', Ruler, 'Area Converter', 'm², acres, hectares, ft² and more', ['area', 'acre', 'hectare', 'square']),
  c('volume-converter', Ruler, 'Volume Converter', 'Litres, gallons, cups, ounces and more', ['volume', 'litre', 'gallon', 'cup']),
  t('roman-numerals', Languages, 'Roman Numeral Converter', 'Numbers to Roman numerals and back', ['roman', 'numeral', 'xiv']),
  t('number-to-words', ListOrdered, 'Number to Words', 'Spell a number out in English', ['words', 'spell', 'number']),
  t('amount-in-words', Banknote, 'Amount in Words (Cheque Writer)', 'Write a money amount the way it goes on a cheque', ['cheque', 'check', 'amount', 'words']),

  // Dates and time
  c('date-difference', CalendarRange, 'Date Difference', 'Years, months and days between two dates', ['date', 'difference', 'days between']),
  c('age-calculator', User, 'Age Calculator', 'Exact age, days lived and the next birthday', ['age', 'birthday', 'dob']),
  c('add-days', CalendarPlus, 'Add / Subtract Days', 'Add or subtract days, weeks, months or years from a date', ['add days', 'date math']),
  c('working-days', CalendarCheck, 'Working Days Calculator', 'Business days between dates, or a date after N working days', ['business days', 'workdays', 'holidays']),
  c('week-number', CalendarDays, 'Week Number', 'ISO week, day of year and quarter for any date', ['week', 'iso week', 'quarter']),
  c('iso-8601', CalendarClock, 'ISO 8601 Formatter', 'A date and time in every ISO 8601 style', ['iso 8601', 'rfc 3339', 'timestamp']),
  c('relative-time', Clock, 'Relative Time', 'How long ago or from now a moment is, in words', ['ago', 'from now', 'relative']),
  c('duration-calculator', Hourglass, 'Duration Calculator', 'The time between two date-times', ['duration', 'elapsed', 'hours between']),
  c('time-calculator', Clock, 'Time Calculator', 'Add or subtract days, hours, minutes and seconds', ['time math', 'hours', 'minutes']),
  c('time-zone-converter', Globe, 'Time Zone Converter', 'Convert a time between zones, with daylight saving handled', ['timezone', 'utc', 'meeting']),
  e('clock', 'world-clock', Globe, 'World Clock', 'Live clocks for the cities you pick', ['clock', 'time zones', 'cities'], { kind: 'worldclock' }),
  e('clock', 'countdown', CalendarClock, 'Countdown', 'Count down to a date and time', ['countdown', 'deadline', 'event'], { kind: 'countdown' }),
  e('clock', 'stopwatch', Timer, 'Stopwatch', 'Start, stop and lap', ['stopwatch', 'lap'], { kind: 'stopwatch' }),
  e('clock', 'countdown-timer', TimerReset, 'Countdown Timer', 'A timer that beeps at zero', ['timer', 'alarm', 'kitchen'], { kind: 'timer' }),
  e('clock', 'pomodoro-timer', Timer, 'Pomodoro Timer', 'Focus and break cycles', ['pomodoro', 'focus', 'study'], { kind: 'pomodoro' }),

  // Random
  c('random-number', Dices, 'Random Number Generator', 'Whole or decimal numbers in a range, with or without repeats', ['random', 'number', 'lottery']),
  c('random-color', Palette, 'Random Color Generator', 'Random colors as hex, RGB or HSL', ['random', 'color', 'colour']),
  c('random-name', Users, 'Random Name Generator', 'Made-up names for test data', ['random', 'name', 'test data']),
  c('random-picker', Shuffle, 'Random Picker', 'Pick one or more items from your own list', ['random', 'picker', 'draw', 'wheel']),
  c('dice-coin', Dices, 'Dice Roller & Coin Flip', 'Roll d4 to d100 or flip coins', ['dice', 'coin', 'd20']),

  // Health
  c('bmi-calculator', HeartPulse, 'BMI Calculator', 'Body mass index with the WHO categories', ['bmi', 'weight', 'health']),
  c('calorie-calculator', Flame, 'Calorie Calculator (TDEE)', 'Maintenance calories and targets for loss or gain', ['calories', 'tdee', 'bmr']),
  c('running-pace', Footprints, 'Running Pace Calculator', 'Pace, speed and finish times for common races', ['running', 'pace', 'marathon', '5k']),

  // Sound
  e('audio', 'tone-generator', AudioLines, 'Tone Generator', 'A pure tone at any frequency from 20 Hz to 20 kHz', ['tone', 'frequency', 'hertz', 'sine'], { kind: 'tone' }),
  e('audio', 'noise-generator', Waves, 'White / Pink / Brown Noise', 'Steady background noise for focus and sleep', ['noise', 'white noise', 'sleep', 'focus'], { kind: 'noise' }),
  e('audio', 'metronome', Music, 'Metronome', 'Tempo with accents and tap tempo', ['metronome', 'bpm', 'tempo', 'music'], { kind: 'metronome' }),

  // Codes
  e('vcard', 'contact-qr', Contact, 'Contact QR Code (vCard)', 'A QR code that adds you to someone’s contacts', ['vcard', 'contact', 'business card', 'qr']),
  e('qrscan', 'qr-scanner', ScanLine, 'QR Code Scanner', 'Read a QR code from a picture or the camera', ['qr', 'scan', 'decode', 'camera']),
  e('barcode', 'barcode-generator', Barcode, 'Barcode Generator', 'Code 128, EAN-13, EAN-8 and UPC-A barcodes as PNG or SVG', ['barcode', 'code128', 'ean', 'upc']),
  e('barcode', 'ean13-barcode', Barcode, 'EAN-13 Barcode', 'An EAN-13 barcode with the check digit worked out', ['ean13', 'barcode', 'isbn'], { kind: 'ean13' }),
  e('barcode', 'upca-barcode', Barcode, 'UPC-A Barcode', 'A UPC-A barcode with the check digit worked out', ['upc', 'barcode', 'retail'], { kind: 'upca' }),
];
