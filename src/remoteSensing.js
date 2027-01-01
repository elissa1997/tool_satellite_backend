// 下载风云4B遥感影像
const fs = require('fs');
const axios = require('axios');
const path = require('path');
const dayjs = require('dayjs');
const xml2js = require('xml2js');


let remoteSensingList = {
  // 风云4B AGRI 72小时
  FY4B_CHINA_AGRI_72H: {
    name: 'FY4B_CHINA_AGRI_72H',
    xmlUrl: 'https://img.nsmc.org.cn/CLOUDIMAGE/FY4B/AGRI/GCLR/SEC/xml/FY4B-china-72h.xml',
    cleanDataFun: function (body) {
      let xml = body.toString();
      xml2js.parseString(xml ,(err, res) => {

        remoteSensingList.FY4B_CHINA_AGRI_72H.listArray = res.imagelist.image.map(item => {
          // 如果item['$'].url中存在thumb字符串，则不返回
          if (item['$'].url.indexOf('thumb') === -1) {
            item['$'].time = item['$'].time.replace(":", "-");
            return item['$']
          }
        }).filter(value => value !== undefined);
      })
    },
    listArray: undefined
  },

  // 风云4A LMI 闪电监测
  FY4A_CHINA_LMI: {
    name: 'FY4A_CHINA_LMI',
    xmlUrl: 'https://img.nsmc.org.cn/PORTAL/NSMC/XML/FY4A/LMI.xml',
    cleanDataFun: function (body) {
      let xml = body.toString();
      xml2js.parseString(xml ,(err, res) => {
        remoteSensingList.FY4A_CHINA_LMI.listArray = res.imagelist.image.map(item => {
          item['$'].time = item['$'].time.replace(":", "-");
          return item['$']
        })
      })
    },
    listArray: undefined
  }
}

const BASE_DIR = process.env.DATA_DIR || '/data/remoteSensing';

let FY4B_CHINA_AGRI_72H_img_path = path.join(BASE_DIR, 'FY4B_CHINA_AGRI_72H');
let FY4A_CHINA_LMI_img_path = path.join(BASE_DIR, 'FY4A_CHINA_LMI');
let fileList_Json_path = path.join(BASE_DIR, 'fileList.json');

// let FY4B_CHINA_AGRI_72H_img_path = path.resolve(`/opt/web/cdn/tool/remoteSensing/FY4B_CHINA_AGRI_72H`);
// let FY4A_CHINA_LMI_img_path = path.resolve(`/opt/web/cdn/tool/remoteSensing/FY4A_CHINA_LMI`);
// let fileList_Json_path = path.resolve(`/opt/web/cdn/tool/remoteSensing/fileList.json`);
let imgNum = 20;
// 获取云图文件列表
async function getFileList(remoteSensingType) {
  let res = await axios({
    url: remoteSensingType.xmlUrl,
    method: "GET",
    headers: {
      'Accept': 'application/xml, text/xml, */*; q=0.01',
      'Accept-Encoding': 'gzip, deflate',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Host': 'img.nsmc.org.cn',
      'Pragma': 'no-cache',
      'Referer': 'http://www.nsmc.org.cn/',
      'Upgrade-Insecure-Requests': '1',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36 Edg/117.0.2045.55'
    }
  })

  if (res.status === 200) {
    remoteSensingType.cleanDataFun(res.data);
  }
}

// 更新文件列表json
function updateFileListJson() {
  let file = {
    FY4B_CHINA_AGRI_72H: {
      name: 'FY4B_CHINA_AGRI_72H',
      list: remoteSensingList.FY4B_CHINA_AGRI_72H.listArray.slice(0, imgNum)
    },

    FY4A_CHINA_LMI: {
      name: 'FY4A_CHINA_LMI',
      list: remoteSensingList.FY4A_CHINA_LMI.listArray.slice(0, imgNum)
    }
  }

  fs.writeFileSync(fileList_Json_path, JSON.stringify(file));
}

// 缓存图像
async function cacheImg(imgPath, jsonTypeKey) {
  
  const jsonData = JSON.parse(fs.readFileSync(fileList_Json_path, 'utf8'));

  let existsFileList = fs.readdirSync(imgPath);
  
  for (let index = 0; index < jsonData[jsonTypeKey].list.length; index++) {
    const jsonDataObj = jsonData[jsonTypeKey].list[index];

    if (existsFileList.includes(`${jsonDataObj.time}.jpg`)) {
      console.log("图片已存在");
    }else{

      let imgData = await axios.get(jsonDataObj.url,{
        responseType: 'arraybuffer',
      })
    
      fs.writeFileSync(path.join(imgPath, `/${jsonDataObj.time}.jpg`), imgData.data);
      console.log(`${jsonDataObj.time}保存完成`);
    }
    setTimeout(() => {}, 500);
  }

  // 删除不存在图像
  for (let index = 0; index < existsFileList.length; index++) {
    const file = existsFileList[index];
    if (!jsonData[jsonTypeKey].list.some(obj => `${obj.time}.jpg` === file)) {
      let delpath = path.join(imgPath, `/${file}`)
      if (fs.existsSync(delpath)) {
        fs.unlinkSync(delpath);
        console.log(`json文件中图片${file}不存在，已删除`)
      }
    }
    
  }
  

}

async function main() {
  await getFileList(remoteSensingList.FY4B_CHINA_AGRI_72H);
  await getFileList(remoteSensingList.FY4A_CHINA_LMI);
  updateFileListJson();

  cacheImg(FY4B_CHINA_AGRI_72H_img_path, "FY4B_CHINA_AGRI_72H");
  cacheImg(FY4A_CHINA_LMI_img_path, "FY4A_CHINA_LMI");

}

main();
