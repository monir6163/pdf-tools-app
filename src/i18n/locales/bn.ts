import type { DeepPartial } from '../types';
import type { Translation } from './en';

const bn: DeepPartial<Translation> = {
  common: {
    cancel: 'বাতিল',
    done: 'সম্পন্ন',
    retry: 'আবার চেষ্টা করুন',
    delete: 'মুছুন',
    rename: 'নাম পরিবর্তন',
    save: 'সংরক্ষণ',
    share: 'শেয়ার',
    open: 'খুলুন',
    continue: 'চালিয়ে যান',
    skip: 'এড়িয়ে যান',
    next: 'পরবর্তী',
    remove: 'সরান',
    moveUp: 'উপরে সরান',
    moveDown: 'নিচে সরান',
    rotate: 'ঘোরান',
    pages_one: '{{count}} পৃষ্ঠা',
    pages_other: '{{count}} পৃষ্ঠা',
    files_one: '{{count}}টি ফাইল',
    files_other: '{{count}}টি ফাইল',
    outputName: 'ফাইলের নাম',
    pickAnother: 'অন্য ফাইল বাছুন',
    fromMyFiles: 'আমার ফাইল থেকে',
  },
  tabs: { home: 'হোম', scan: 'স্ক্যান', files: 'ফাইল', settings: 'সেটিংস' },
  tools: {
    imageToPdf: { title: 'ছবি থেকে PDF', desc: 'ছবিকে PDF বানান' },
    pdfToImage: { title: 'PDF থেকে ছবি', desc: 'পৃষ্ঠা JPG বা PNG হিসেবে' },
    merge: { title: 'PDF একত্র করুন', desc: 'একাধিক PDF জুড়ুন' },
    split: { title: 'PDF ভাগ করুন', desc: 'পৃষ্ঠা আলাদা করুন' },
    compress: { title: 'PDF ছোট করুন', desc: 'ফাইলের আকার কমান' },
    scan: { title: 'স্ক্যান', desc: 'ক্যামেরা দিয়ে স্ক্যান' },
    edit: { title: 'PDF এডিট', desc: 'পেজ ঘোরান, সাজান, টেক্সট ও ওয়াটারমার্ক' },
  },
  home: {
    greeting: 'আপনি কী করতে চান?',
    recent: 'সাম্প্রতিক ফাইল',
    seeAll: 'সব দেখুন',
    noRecent: 'আপনার তৈরি ফাইল এখানে দেখা যাবে।',
    privacy: 'সব কাজ আপনার ফোনেই হয়। কোনো ফাইল আপলোড হয় না।',
  },
  settings: {
    title: 'সেটিংস',
    theme: 'থিম',
    themes: { system: 'সিস্টেম', light: 'লাইট', dark: 'ডার্ক' },
    language: 'ভাষা',
    systemLanguage: 'ডিভাইসের ভাষা',
  },
};

export default bn;
