const path=require('node:path'),{spawn}=require('node:child_process');
const electron=require('./engine.cjs')();
const child=spawn(electron,[path.resolve(__dirname,'..')],{stdio:'inherit'});
child.on('exit',code=>process.exitCode=code);

