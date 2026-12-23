/* El Chistómetro digital · Sym Books */
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));

(function(){var c=document.createElement("style");c.textContent="\n@font-face{font-family:\"Pincel\";src:url(data:font/woff2;base64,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) format(\"woff2\")}\n@font-face{font-family:\"Fira C\";font-weight:500;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n@font-face{font-family:\"Fira C\";font-weight:700;src:url(data:font/woff2;base64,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) format(\"woff2\")}\n#chisto{--papel:#FDFAF0;--tinta:#15130F;--azul:#12307A;--rojo:#C4201E;--oro:#F2B01E;--gris:#5B5A66;--linea:#C9D2E8;\n background:var(--papel);color:var(--tinta);font:500 18px/1.4 \"Fira C\",\"Arial Narrow\",sans-serif;min-height:100vh;min-height:100dvh;box-sizing:border-box;padding:12px;text-align:left;-webkit-text-size-adjust:100%}\n#chisto *,#chisto *::before,#chisto *::after{box-sizing:border-box}\n#chisto .hoja{max-width:460px;margin:0 auto;border:4px double var(--azul);padding:16px 16px 24px;min-height:calc(100dvh - 24px);display:flex;flex-direction:column;position:relative}\n#chisto h1,#chisto h2,#chisto h3,#chisto p,#chisto ul,#chisto ol{margin:0;padding:0}\n#chisto ul,#chisto ol{list-style:none}\n#chisto h2{font:400 30px/1.15 \"Pincel\",cursive;color:var(--tinta);text-align:center;text-wrap:balance}\n#chisto .sub{text-align:center;color:var(--gris);text-wrap:balance;margin-top:6px}\n#chisto .logo{display:block;width:100%;max-width:340px;margin:0 auto}\n#chisto .logo.peq{max-width:170px;margin-bottom:14px}\n#chisto .duo{display:flex;justify-content:space-between;align-items:flex-end;margin:8px 4px -4px}\n#chisto .duo img{display:block;width:44%;height:auto}\n#chisto .marco{background:#fff;border:3px solid var(--oro);border-radius:16px;padding:18px 16px;position:relative}\n#chisto label{display:block;font-weight:700;margin-bottom:6px}\n#chisto input{width:100%;height:52px;border:2px solid var(--azul);border-radius:10px;background:var(--papel);color:var(--tinta);font:500 20px \"Fira C\",sans-serif;padding:0 14px;margin:0}\n#chisto input::placeholder{color:#77768a}\n#chisto input.cod{font:400 23px \"Pincel\",cursive;letter-spacing:.1em;text-transform:uppercase;text-align:center;padding:0 0 0 .1em}\n#chisto input.cod::placeholder{letter-spacing:0;font:500 18px \"Fira C\",sans-serif;text-transform:none}\n#chisto button{font:700 20px/1.2 \"Fira C\",sans-serif;min-height:54px;border-radius:12px;border:2px solid var(--azul);background:#fff;color:var(--azul);padding:10px 16px;cursor:pointer;width:100%;touch-action:manipulation}\n#chisto button.si{background:var(--rojo);border-color:var(--rojo);color:#fff;box-shadow:0 4px 0 #8b1412}\n#chisto button.si:active{transform:translateY(3px);box-shadow:0 1px 0 #8b1412}\n#chisto button.txt{border:0;background:none;text-decoration:underline;text-underline-offset:3px;min-height:44px;font-weight:500;font-size:17px;box-shadow:none}\n#chisto button:disabled{opacity:.45;cursor:default}\n#chisto :focus-visible{outline:3px solid var(--oro);outline-offset:3px}\n#chisto .fila{display:flex;gap:10px}#chisto .fila>*{flex:1;min-width:0}\n#chisto .o{display:flex;align-items:center;gap:12px;color:var(--gris);margin:16px 0 12px}\n#chisto .o::before,#chisto .o::after{content:\"\";flex:1;border-top:2px solid var(--linea)}\n#chisto .aviso{color:#A01715;font-weight:700;margin-top:10px}#chisto .aviso:empty{display:none}\n#chisto .pie{margin-top:auto;padding-top:18px;display:grid;gap:10px}\n#chisto .tecla{display:flex;justify-content:center;gap:8px;margin:12px 0 4px}\n#chisto .tecla b{font:400 40px/1 \"Pincel\",cursive;width:62px;height:70px;display:grid;place-items:center;background:var(--azul);color:#fff;border-radius:10px;border-bottom:5px solid #0a1d4d}\n#chisto .qr{display:block;width:168px;margin:12px auto 0}\n#chisto .gente{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px}\n#chisto .gente li{display:flex;align-items:center;gap:8px;padding:4px 16px 4px 4px;border-radius:99px;border:2px solid var(--linea);background:#fff;font-weight:700;max-width:100%}\n#chisto .gente li span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n#chisto .ini{flex:none;width:44px;height:44px;border-radius:50%;position:relative}#chisto .ini img{display:block;width:44px;height:44px;border-radius:50%}#chisto .ya .ini::after{content:\"✓\";position:absolute;right:-5px;bottom:-4px;width:22px;height:22px;border-radius:50%;background:#3F7A1E;color:#fff;font-size:15px;line-height:22px;text-align:center}\n#chisto .gente li.ya{border-color:#3F7A1E;background:#EDF6E6}\n#chisto .tuyo{display:flex;gap:14px;align-items:flex-end}#chisto .tuyo>div{flex:1;min-width:0}\n#chisto .av{display:block;border-radius:50%;border:3px solid var(--azul);background:#fff}\n#chisto button.elav{width:88px;flex:none;min-height:0;padding:0;border:0;background:none;font-size:16px;font-weight:500;text-decoration:underline;text-underline-offset:3px;line-height:1.3}\n#chisto .elav .av{width:88px;height:88px;margin-bottom:3px}\n#chisto .avs{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:14px}#chisto .avs[hidden]{display:none}\n#chisto .avs button{padding:0;border:0;background:none;min-height:0;border-radius:50%;line-height:0}\n#chisto .avs .av{width:100%;height:auto;border-color:transparent}#chisto .avs [aria-pressed=true] .av{border-color:var(--rojo);box-shadow:0 0 0 2px var(--rojo)}\n#chisto button.musica{position:absolute;top:10px;right:10px;width:46px;height:46px;min-height:0;padding:9px;border-radius:50%;z-index:4;background:var(--papel)}\n#chisto .musica svg{display:block;width:100%;height:100%}#chisto .musica[aria-pressed=true] .no{display:none}#chisto .musica[aria-pressed=false]{color:var(--gris);border-color:var(--linea)}\n#chisto .con-m .logo:not(.peq){max-width:270px}\n#chisto .rotulo{align-self:center;background:var(--rojo);color:#fff;font-weight:700;letter-spacing:.04em;padding:5px 22px;font-size:20px;clip-path:polygon(0 0,100% 0,95% 100%,5% 100%);margin:0 auto 10px;display:table}\n#chisto .paso{display:flex;align-items:center;gap:12px;margin:14px 0}\n#chisto .paso button{width:64px;flex:none;font-size:30px;padding:0}\n#chisto .paso input{font:400 58px/1 \"Pincel\",cursive;height:92px;text-align:center;padding:0;-moz-appearance:textfield}\n#chisto .paso input::-webkit-inner-spin-button{appearance:none}\n#chisto .dial{display:block;width:calc(100% + 16px);margin:6px -8px 0;overflow:visible;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}\n#chisto .dial:focus{outline:none}#chisto .dial:focus-visible .aguja path{stroke:#12307A;stroke-width:6}#chisto .dial.fijo{cursor:default;touch-action:auto}\n#chisto .aguja{transition:transform .28s cubic-bezier(.3,1.5,.5,1)}\n#chisto .arrastra .aguja{transition:none}\n#chisto .revela .aguja{transition:transform 1.5s cubic-bezier(.25,1.35,.4,1)}\n#chisto .cara{transition:transform .2s;transform-box:fill-box;transform-origin:center}\n#chisto .cara.on{transform:scale(1.2)}\n#chisto .nota{text-align:center;font:400 32px/1.1 \"Pincel\",cursive;min-height:36px;margin-top:4px}\n#chisto .media{text-align:center;font:400 68px/1 \"Pincel\",cursive;font-variant-numeric:tabular-nums}\n#chisto .lista li{display:flex;align-items:center;gap:12px;padding:7px 2px;border-bottom:2px solid var(--linea)}\n#chisto .lista li:last-child{border:0}\n#chisto .lista img{width:46px;height:auto;flex:none;display:block}#chisto .lista img.av{border-width:2px;height:46px}\n#chisto .lista .q{flex:1;min-width:0;overflow-wrap:anywhere}#chisto .lista .q b{display:block}\n#chisto .lista .q small{font-size:16px;color:var(--gris)}\n#chisto .lista .v{font:400 26px/1 \"Pincel\",cursive;font-variant-numeric:tabular-nums}\n#chisto .bloque{margin-top:16px}\n#chisto .bloque h3{font-size:20px;font-weight:700;color:var(--azul);margin-bottom:4px}\n#chisto .ant{background:#fff;border:3px solid var(--oro);border-radius:16px;padding:10px 12px;margin-bottom:22px;text-align:center}\n#chisto .ant ul{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:8px}#chisto .ant span{position:relative;display:block}#chisto .ant .av{width:46px;height:46px;border-width:2px}\n#chisto .ant i{position:absolute;right:-6px;bottom:-4px;min-width:24px;height:24px;border-radius:12px;border:2px solid #fff;font:700 16px/20px \"Fira C\",sans-serif;color:var(--tinta)}\n#chisto .cien{display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin-top:10px}\n#chisto .cien span{aspect-ratio:1;display:grid;place-items:center;border-radius:5px;border:1.5px solid var(--linea);font-size:14px;letter-spacing:-.03em;color:var(--gris);background:#fff}\n#chisto .cien span[data-s]{color:var(--tinta);font-weight:700;border-color:transparent}\n#chisto .cien [data-s=\"1\"]{background:#FF8A78}#chisto .cien [data-s=\"2\"]{background:#FFAF57}#chisto .cien [data-s=\"3\"]{background:#FFD65C}#chisto .cien [data-s=\"4\"]{background:#9CD06C}#chisto .cien [data-s=\"5\"]{background:#6CC1F2}\n#chisto .barra{position:absolute;left:12px;right:12px;top:8px;background:var(--tinta);color:#fff;border-radius:10px;padding:10px 14px;text-align:center;z-index:5}\n#chisto .barra[hidden]{display:none}\n@media (max-width:350px){#chisto .logo.peq{max-width:140px}}\n@media (prefers-reduced-motion:reduce){#chisto .aguja,#chisto .revela .aguja,#chisto .cara{transition:none}}\n";document.head.appendChild(c);var d=document.getElementById("chisto-app");if(!d){d=document.createElement("div");document.body.appendChild(d)}d.innerHTML="<div id=\"chisto\"><div class=\"hoja\"><div class=\"barra\" role=\"status\" hidden>Se ha cortado la conexión. Reconectando…</div><button class=\"musica\" type=\"button\" aria-label=\"Música\" aria-pressed=\"false\" hidden><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 18V5l11-2v13\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><circle cx=\"17\" cy=\"16\" r=\"3\"/><path class=\"no\" d=\"M2 2l20 20\" stroke=\"#C4201E\" stroke-width=\"3\"/></svg></button><div id=\"ch-v\"></div></div></div>"})();

(function(){
"use strict";
/* ---------- Ajustes ---------- */
var BROKER=window.CHISTO_BROKER||"wss://broker.hivemq.com:8884/mqtt"; // servidor público de pruebas
var RAIZ="chistometro/v1/", VER_NOTA=8, AUSENTE=window.CHISTO_AUSENTE||45000, TOTAL=100, MAXJ=14, HORAS=12;
var IMG={wong:"data:image/webp;base64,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",chang:"data:image/webp;base64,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",titulo:"data:image/webp;base64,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",1:"data:image/webp;base64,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",2:"data:image/webp;base64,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",3:"data:image/webp;base64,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",4:"data:image/webp;base64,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",5:"data:image/webp;base64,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"};
var AV=[["Wong","data:image/webp;base64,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"],["Maestro Chang","data:image/webp;base64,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"],["Panda","data:image/webp;base64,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"],["Tigre","data:image/webp;base64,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"],["Dragón","data:image/webp;base64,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"],["Mono","data:image/webp;base64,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"],["Grulla","data:image/webp;base64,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"],["Tortuga","data:image/webp;base64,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"],["Pez","data:image/webp;base64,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"],["Conejo","data:image/webp;base64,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"],["Gallo","data:image/webp;base64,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"],["Zorro","data:image/webp;base64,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"],["Abuela","data:image/webp;base64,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"],["Guerrera","data:image/webp;base64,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"]];
var NOTA=["","Malísimo","Bufff…","No está mal","¡Bueno!","¡Buenísimo!"];
var COL=["","#F0472F","#F7891C","#F9BE25","#6FB53C","#1F9CE0"];
var V=document.getElementById("ch-v"),R=document.getElementById("chisto"),barra=R.querySelector(".barra");
var ls={get:function(k){try{return JSON.parse(localStorage.getItem("chisto."+k))}catch(e){return null}},set:function(k,v){try{v==null?localStorage.removeItem("chisto."+k):localStorage.setItem("chisto."+k,JSON.stringify(v))}catch(e){}}};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return"&#"+c.charCodeAt(0)+";"})}
function n1(x){return x.toFixed(1).replace(".",",")}
function azar(n){var a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n}
function nuevoCodigo(){var L="BCDFGHJKLMNPQRTVWXZ",s="";for(var i=0;i<4;i++)s+=L[azar(L.length)];return s}
function $(s){return V.querySelector(s)}
function al(s,f,ev){var e=$(s);if(e)e.addEventListener(ev||"click",f)}

/* ---------- Conexión: MQTT 3.1.1 mínimo sobre WebSocket ---------- */
function Red(url,alAbrir,alMsg,alEstado){
 var ws,ok=false,fin=false,subs=[],cola=[],buf=new Uint8Array(0),ping,pid=1,E=new TextEncoder(),D=new TextDecoder(),espera=800;
 function str(s){var b=E.encode(s),o=new Uint8Array(b.length+2);o[0]=b.length>>8;o[1]=b.length&255;o.set(b,2);return o}
 function pk(h,ps){var n=0;ps.forEach(function(p){n+=p.length});var l=[],x=n;do{var d=x%128;x=x>>7;l.push(x?d|128:d)}while(x);var o=new Uint8Array(1+l.length+n);o[0]=h;o.set(l,1);var i=1+l.length;ps.forEach(function(p){o.set(p,i);i+=p.length});return o}
 function sub(t){ws.send(pk(0x82,[new Uint8Array([pid>>8,pid&255]),str(t),new Uint8Array([0])]));pid=pid%65000+1}
 function lee(d){if(fin)return;var n=new Uint8Array(buf.length+d.length);n.set(buf);n.set(d,buf.length);buf=n;
  for(;;){if(buf.length<2)return;var i=1,m=1,l=0,b;do{if(i>=buf.length)return;b=buf[i++];l+=(b&127)*m;m*=128}while(b&128);if(buf.length<i+l)return;var h=buf[0],p=buf.slice(i,i+l);buf=buf.slice(i+l);
   var t=h>>4;if(t===2){if(p[1]!==0){ws.close();return}ok=true;espera=800;subs.forEach(sub);cola.splice(0).forEach(function(a){ws.send(a)});alEstado(true);alAbrir()}
   else if(t===3){var tl=p[0]<<8|p[1],top=D.decode(p.slice(2,2+tl)),o=2+tl+((h&6)?2:0);var c=D.decode(p.slice(o)),j=null;if(c)try{j=JSON.parse(c)}catch(e){continue}alMsg(top,j)}}}
 function abre(){if(fin)return;buf=new Uint8Array(0);try{ws=new WebSocket(url,"mqtt")}catch(e){alEstado(false);return}ws.binaryType="arraybuffer";
  ws.onopen=function(){ws.send(pk(0x10,[str("MQTT"),new Uint8Array([4,2,0,40]),str("ch"+azar(1e9).toString(36)+Date.now().toString(36))]))};
  ws.onmessage=function(e){lee(new Uint8Array(e.data))};
  ws.onclose=function(){ok=false;if(!fin){alEstado(false);setTimeout(abre,espera);espera=Math.min(espera*1.7,8000)}}}
 ping=setInterval(function(){if(ok)ws.send(new Uint8Array([0xC0,0]))},25000);
 function vis(){if(!document.hidden&&!fin&&ws&&ws.readyState>1){espera=300}}document.addEventListener("visibilitychange",vis);abre();
 this.sub=function(t){if(subs.indexOf(t)<0){subs.push(t);if(ok)sub(t)}};
 this.pub=function(t,o,r){var a=pk(r?0x31:0x30,[str(t),o==null?new Uint8Array(0):E.encode(JSON.stringify(o))]);if(ok)ws.send(a);else cola.push(a)};
 this.lista=function(){return ok};
 this.cierra=function(){fin=true;clearInterval(ping);document.removeEventListener("visibilitychange",vis);setTimeout(function(){try{ws.close()}catch(e){}},300)};
}
/* ---------- Red de mentira para la demo ---------- */
function RedDemo(alAbrir){var bots=[["b1","Abuela",12],["b2","Leo",3],["b3","Marta",11]],visto=-1;this.lista=function(){return true};this.sub=function(){};this.cierra=function(){visto=1e9};
 this.pub=function(t,o){if(!o||!anfi||t.slice(-2)!=="/s")return;if(o.phase==="lobby"&&o.players.length===1)bots.forEach(function(b,i){setTimeout(function(){recibe({t:"hi",id:b[0],name:b[1],a:b[2]})},700+i*600)});
  if(o.phase==="vote"&&o.round>visto){visto=o.round;bots.forEach(function(b,i){setTimeout(function(){recibe({t:"v",id:b[0],r:o.round,x:[2,3,3,4,4,5,5][azar(7)]})},1500+i*1300)})}};setTimeout(alAbrir,150)}

/* ---------- Estado ---------- */
var red=null,yo={id:"",name:ls.get("nombre")||"",a:ls.get("avatar")},anfi=false,demo=false,S=null,votos={},miVoto=0,previo=3,vRonda=-1,pant="casa",aviso="",clave="",tReveal=0,tSig=0,visto={},tBusca=0,wake=null,elige=0,intento=0;
var marcador=ls.get("marcador")||{};
if(!Number.isInteger(yo.a)||!AV[yo.a])yo.a=azar(AV.length);
function cara(a,t){var x=AV[a]||AV[0];return'<img class="av" alt="'+(t?x[0]:"")+'" src="'+x[1]+'">'}
function deNombre(n){var p=S.players.filter(function(q){return q.name===n})[0];return p?p.a:0}
function tS(c){return RAIZ+c+"/s"}function tH(c){return RAIZ+c+"/h"}
function nid(){return"j"+azar(4e9).toString(36)+Date.now().toString(36).slice(-4)}
function guarda(){if(!S||demo)return;ls.set("sala",{id:yo.id,name:yo.name,code:S.code,anfi:anfi,S:anfi?S:null,votos:anfi?votos:null,ts:Date.now()})}
function emite(){S.ts=Date.now();red.pub(tS(S.code),S,true);guarda();pinta()}
var lista=null;
function prepara(){if(!lista){var L={f:function(){},m:function(){},e:function(){}};L.red=new Red(BROKER,function(){L.f()},function(t,m){L.m(t,m)},function(o){L.e(o)});lista=L}}
function conecta(f){if(red)red.cierra();if(demo){red=new RedDemo(f);return}prepara();var L=lista;lista=null;red=L.red;L.m=llega;L.e=function(ok){barra.hidden=ok||pant==="casa"||pant==="espera"};L.f=f;if(red.lista())f()}
function vigila(){try{if(navigator.wakeLock&&!document.hidden)navigator.wakeLock.request("screen").then(function(w){wake=w},function(){})}catch(e){}}
document.addEventListener("visibilitychange",function(){if(S)vigila()});

function crea(){if(quiere!==false)musica(true);yo.id=nid();anfi=true;votos={};var c=nuevoCodigo();pant="espera";aviso="";pinta();
 var hecho=false;conecta(function(){if(hecho){red.pub(tS(S.code),S,true);return}hecho=true;S={v:1,code:c,host:yo.id,phase:"lobby",n:0,round:0,players:[{id:yo.id,name:yo.name,a:yo.a}],voted:[],votes:{},avg:0,log:[]};pant="sala";red.sub(tH(c));vigila();emite()});
 limite("No hemos podido conectar. Comprueba la conexión a internet y vuelve a intentarlo.")}
function entra(c,id){if(quiere===true&&!anfi)musica(true);yo.id=id||nid();anfi=false;S=null;intento=c;pant="espera";aviso="";pinta();conecta(function(){red.sub(tS(c));hola()});
 limite("No encontramos la sala "+c+". Comprueba el código con quien la ha creado.")}
function limite(m){clearTimeout(tBusca);tBusca=setTimeout(function(){if(pant==="espera"){casa(m)}},9000)}
function hola(){red.pub(tH(S?S.code:intento),{t:"hi",id:yo.id,name:yo.name,a:yo.a})}
function llega(t,m){
 if(t.slice(-2)==="/h"){if(anfi&&m)recibe(m);return}
 if(anfi)return;
 if(!m||!m.code){if(S&&S.phase!=="end")casa("Quien creó la sala la ha cerrado.");return}
 if(!/^[A-Z]{4}$/.test(m.code)||!Array.isArray(m.players)||!Array.isArray(m.log))return;
 if(!S&&(Date.now()-m.ts>HORAS*36e5||m.phase==="end"&&!m.next)){casa("Esa partida ya ha terminado. Pide el código nuevo.");return}
 if(m.next){entra(m.next,yo.id);return}
 S=m;pant="sala";if(m.phase==="vote"&&m.round!==vRonda){vRonda=m.round;miVoto=0;previo=3}
 if(!m.players.some(function(p){return p.id===yo.id})){if(!hola.t||Date.now()-hola.t>1500){hola.t=Date.now();hola()}}
 if(m.phase==="reveal"){anota(m.log[m.log.length-1]);if(clave.indexOf("reveal")!==0)gong(m.avg)}guarda();vigila();pinta()}
// Si un voto se pierde por el camino, se reenvía hasta que aparece como recibido
setInterval(function(){if(!anfi&&S&&pant==="sala"&&red&&red.lista()&&!document.hidden)red.pub(tH(S.code),{t:"p",id:yo.id});if(anfi&&!demo&&S&&S.phase==="vote")todos()},8000);
setInterval(function(){if(!anfi&&!S&&pant==="espera"&&red&&red.lista())hola();if(!anfi&&S&&red&&red.lista()){if(S.phase==="vote"&&miVoto&&S.voted.indexOf(yo.id)<0)manda();if(!S.players.some(function(p){return p.id===yo.id}))hola()}},2500);
function manda(){var m={t:"v",id:yo.id,r:S.round,x:miVoto};anfi?recibe(m):red.pub(tH(S.code),m)}
/* Solo se ejecuta en el móvil de quien crea la sala */
function recibe(m){if(!S||typeof m.id!=="string")return;visto[m.id]=Date.now();var p=S.players.filter(function(q){return q.id===m.id})[0];
 if(m.t==="hi"){if(!p&&S.phase!=="end"){if(S.players.length>=MAXJ)return;var b=String(m.name||"").trim().slice(0,14)||"Sin nombre",nm=b,i=2;while(S.players.some(function(q){return q.name.toLowerCase()===nm.toLowerCase()}))nm=b+" "+i++;var a=Number.isInteger(m.a)&&AV[m.a]?m.a:0,k=0;while(k++<AV.length&&S.players.some(function(q){return q.a===a}))a=(a+1)%AV.length;S.players.push({id:m.id,name:nm,a:a})}emite()}
 else if(m.t==="v"&&p&&S.phase==="vote"&&m.r===S.round&&[1,2,3,4,5].indexOf(m.x)>=0){votos[m.id]=m.x;S.voted=Object.keys(votos);emite();todos()}
 else if(m.t==="bye"&&p&&m.id!==yo.id){S.players=S.players.filter(function(q){return q.id!==m.id});emite();todos()}}
function esta(p){return demo||p.id===yo.id||Date.now()-(visto[p.id]||0)<AUSENTE}
function todos(){clearTimeout(tReveal);if(S.phase==="vote"&&Object.keys(votos).length&&S.players.every(function(p){return votos[p.id]||!esta(p)}))tReveal=setTimeout(revela,900)}
function revela(){clearTimeout(tReveal);if(!S||S.phase!=="vote")return;var k=Object.keys(votos);if(!k.length)return;var s=0,v={};k.forEach(function(i){s+=votos[i];var p=S.players.filter(function(q){return q.id===i})[0];if(p)v[i]=votos[i]});
 S.votes=v;S.avg=s/k.length;S.phase="reveal";var nom={};S.players.forEach(function(p){if(v[p.id])nom[p.name]=v[p.id]});S.log=S.log.filter(function(l){return l.n!==S.n});S.log.push({n:S.n,avg:S.avg,votes:nom});anota(S.log[S.log.length-1]);emite();if(yo.id===S.host)gong(S.avg)}
function anota(l){if(!l||demo)return;marcador[l.n]={a:l.avg};ls.set("marcador",marcador)}
function empieza(n){S.players.forEach(function(p){if(!visto[p.id])visto[p.id]=Date.now()});S.n=n;S.round++;S.phase="vote";S.voted=[];S.votes={};votos={};miVoto=0;previo=3;emite()}
function sigue(){var u=usados();for(var i=1;i<=TOTAL;i++)if(!u[i])return i;return 1}
function usados(){var u={};S&&S.log.forEach(function(l){u[l.n]=1});if(!demo)Object.keys(marcador).forEach(function(k){u[k]=1});return u}
function elegir(){clearInterval(tSig);if(!S||S.phase==="pick")return;S.phase="pick";elige=sigue();emite()}
function otra(){var viejo=S.code,gente=S.players,c=nuevoCodigo();red.pub(tS(viejo),{code:viejo,players:[],log:[],phase:"end",next:c,ts:Date.now()},true);var r=red;setTimeout(function(){r.pub(tS(viejo),null,true)},60000);
 votos={};S={v:1,code:c,host:yo.id,phase:"lobby",n:0,round:S.round+1,players:[gente.filter(function(p){return p.id===yo.id})[0]],voted:[],votes:{},avg:0,log:[]};red.sub(tH(c));emite()}
function sal(){if(red&&S){if(anfi)red.pub(tS(S.code),null,true);else red.pub(tH(S.code),{t:"bye",id:yo.id})}casa("")}
function casa(m){musica(false);clearTimeout(tBusca);clearTimeout(tReveal);clearInterval(tSig);if(red){red.cierra();red=null}S=null;anfi=false;demo=false;votos={};vRonda=-1;pant="casa";aviso=m||"";prepara();ls.set("sala",null);barra.hidden=true;try{wake&&wake.release()}catch(e){}pinta()}

/* ---------- Sonido ---------- */
// Música original, sintetizada en el móvil: escala pentatónica, cuerda pulsada, flauta y caja china
function compone(sr){
 var bpm=100,oc=30/bpm,compases=16,dur=compases*8*oc,N=Math.round(dur*sr),L=new Float32Array(N);
 var sem=7,azar=function(){sem=(sem*16807)%2147483647;return sem/1073741823.5-1};
 var g={1:0,2:2,3:4,5:7,6:9,a:12,b:14,c:16};function hz(k,o){return 293.66*Math.pow(2,(g[k]+12*(o||0))/12)}
 function pon(i,v){i=((i%N)+N)%N;L[i]+=v}
 function cuerda(t,f,vol,larga,brillo){var p=sr/f-.325,n=Math.floor(p),w=1-(p-n),b=new Float32Array(n+1),i,x=0,l=Math.round(sr*larga),s0=Math.round(t*sr),dc=Math.pow(.001,1/(f*larga*1.15));for(i=0;i<=n;i++){x+=(azar()-x)*brillo;b[i]=x}var j=0,prev=0;for(i=0;i<l;i++){var a=b[j],k=(j+1)%(n+1),y=a*(1-w)+b[k]*w;var z=(y+prev)*.5;prev=y;b[j]=z*dc+ (y-z)*.35*dc;j=k;var e=i>l-400?(l-i)/400:1;pon(s0+i,a*vol*e)}}
 function flauta(t,f,d,vol){var l=Math.round(sr*d),s0=Math.round(t*sr),ph=0;for(var i=0;i<l;i++){var q=i/sr,e=Math.min(1,q/.07)*Math.min(1,(d-q)/.12);var v=1+Math.sin(q*34)*.006*Math.min(1,q/.4);ph+=2*Math.PI*f*v/sr;pon(s0+i,(Math.sin(ph)+.28*Math.sin(2*ph)+.08*Math.sin(3*ph)+azar()*.025)*e*vol)}}
 function caja(t,f,vol){var l=Math.round(sr*.09),s0=Math.round(t*sr);for(var i=0;i<l;i++){var q=i/sr;pon(s0+i,(Math.sin(2*Math.PI*f*q)+.5*Math.sin(2*Math.PI*f*2.71*q))*Math.exp(-q*62)*vol)}}
 function tambor(t,vol){var l=Math.round(sr*.3),s0=Math.round(t*sr),ph=0;for(var i=0;i<l;i++){var q=i/sr;ph+=2*Math.PI*(62+70*Math.exp(-q*28))/sr;pon(s0+i,Math.sin(ph)*Math.exp(-q*13)*vol)}}
 var mel=["3.565.32","1.232...","3.56a.65","6.535...","a.a65.65","3.532...","12356.53","2.321...",
          "6.5.6.a.","b.a.6...","5.653.2.","3...5...","3.236.5.","a.b.a.65","3.53212.","1..5a..."];
 var fla={8:[["6",0,3],["a",4,4]],9:[["b",0,3],["a",3,1],["6",4,4]],10:[["5",0,4],["3",4,4]],11:[["3",0,4],["5",4,4]],12:[["3",0,4],["6",4,4]],13:[["a",0,2],["b",2,2],["a",4,3]],14:[["5",0,3],["3",3,1],["2",4,4]],15:[["1",0,7]]};
 var baj=["15","15","65","25","65","25","15","51","62","26","15","65","16","25","51","15"];
 mel.forEach(function(c,m){var t=m*8*oc;for(var i=0;i<8;i++){if(c[i]!=="."){var sw=i%2?oc*.12:0;cuerda(t+i*oc+sw,hz(c[i],m>7?0:0),m>7?.3:.42,.95,.62);if(i===0)cuerda(t+.012,hz(c[i],-1),.2,.9,.5)}
   if("x.xx.xx."[i]==="x")caja(t+i*oc+(i%2?oc*.12:0),i%4===0?760:1010,i%4===0?.085:.055)}
  cuerda(t,hz(baj[m][0],-2),.5,1.3,.3);cuerda(t+4*oc,hz(baj[m][1],-2),.42,1.2,.3);tambor(t,.3);tambor(t+4*oc,.17);if(m%4===3)tambor(t+7*oc,.2);
  (fla[m]||[]).forEach(function(n){flauta(t+n[1]*oc,hz(n[0],0),n[2]*oc*.97,.095)});
  if(m===7||m===15)["1","2","3","5","6","a","b","c"].forEach(function(k,i){cuerda(t+4.6*oc+i*.055,hz(k,0),.17,.8,.7)})});
 var d=Math.round(oc*1.5*sr),mx=0,i;var S=L.slice();for(i=0;i<N;i++)S[i]+=.16*L[(i-d+N)%N]+.07*L[(i-2*d+N)%N];for(i=0;i<N;i++){S[i]=Math.tanh(S[i]*1.1);mx=Math.max(mx,Math.abs(S[i]))}for(i=0;i<N;i++)S[i]*=.85/mx;return S}

var bm=R.querySelector(".musica"),A=null,salida=null,gM=null,pista=null,suena=false,pidiendo=false;
var quiere=ls.get("musica"); // null: solo suena en el móvil de quien crea la sala
function audio(){try{if(!A){A=new(window.AudioContext||window.webkitAudioContext)();salida=A.createGain();salida.gain.value=.9;salida.connect(A.destination);gM=A.createGain();gM.gain.value=0;gM.connect(salida)}if(A.state!=="running")A.resume()}catch(e){A=null}return A}
function nivel(){if(!gM)return;var v=!suena?0:S&&S.phase==="vote"?.2:.55;gM.gain.cancelScheduledValues(A.currentTime);gM.gain.setTargetAtTime(v,A.currentTime,.35)}
function musica(si){suena=si;bm.setAttribute("aria-pressed",si);if(!si){nivel();return}if(!audio())return;if(pista){nivel();return}if(pidiendo)return;pidiendo=true;
 function listo(d){try{var b=A.createBuffer(1,d.length,22050);b.getChannelData(0).set(d);pista=A.createBufferSource();pista.buffer=b;pista.loop=true;pista.connect(gM);pista.start();nivel()}catch(e){}}
 try{var u=URL.createObjectURL(new Blob([compone.toString()+";postMessage(compone(22050))"],{type:"text/javascript"})),w=new Worker(u);w.onmessage=function(e){listo(e.data);w.terminate();URL.revokeObjectURL(u)};w.onerror=function(){listo(compone(22050))}}catch(e){setTimeout(function(){listo(compone(22050))},50)}}
bm.addEventListener("click",function(){quiere=!suena;ls.set("musica",quiere);musica(quiere)});
document.addEventListener("visibilitychange",function(){if(!A)return;document.hidden?A.suspend():A.resume()});
function golpe(f,d,i,l){var o=A.createOscillator(),g=A.createGain();o.frequency.setValueAtTime(f,d);o.frequency.exponentialRampToValueAtTime(f*.45,d+l*.75);g.gain.setValueAtTime(i,d);g.gain.exponentialRampToValueAtTime(.001,d+l);o.connect(g).connect(salida);o.start(d);o.stop(d+l+.02)}
function ruido(d,l,i,f,sube){var b=A.createBuffer(1,A.sampleRate*l,A.sampleRate),x=b.getChannelData(0),n=x.length;for(var k=0;k<n;k++)x[k]=(Math.random()*2-1)*(sube?.15+.85*k/n:Math.pow(1-k/n,3));var s=A.createBufferSource(),h=A.createBiquadFilter(),g=A.createGain();h.type=sube?"bandpass":"highpass";h.frequency.value=f;g.gain.value=i;s.buffer=b;s.connect(h).connect(g).connect(salida);s.start(d)}
// Redoble mientras la aguja se mueve y «ba-dum-tss» al caer. Con notas flojas, un gong
function gong(a){if(!suena||!audio())return;try{var t=A.currentTime+.05;for(var i=0;i<20;i++)golpe(210,t+i*.055,.05+i*.009,.07);t+=1.2;
 if(a>=2.5){golpe(200,t,.5,.2);golpe(140,t+.16,.5,.2);ruido(t+.36,.9,a>=4?.4:.22,5500)}
 else[98,147,233,311].forEach(function(f,k){var o=A.createOscillator(),g=A.createGain();o.frequency.setValueAtTime(f*1.03,t);o.frequency.exponentialRampToValueAtTime(f*.97,t+2);g.gain.setValueAtTime(.32/(k+1),t);g.gain.exponentialRampToValueAtTime(.001,t+2.4);o.connect(g).connect(salida);o.start(t);o.stop(t+2.5)})}catch(e){}}
// Una nota de cuerda por cada posición de la aguja
function toque(x){if(!suena||!A||A.state!=="running")return;var f=[0,294,330,370,440,587][x],t=A.currentTime;[1,2,3].forEach(function(k){var o=A.createOscillator(),g=A.createGain();o.type="triangle";o.frequency.value=f*k;g.gain.setValueAtTime(.16/k/k,t);g.gain.exponentialRampToValueAtTime(.001,t+.45/k);o.connect(g).connect(salida);o.start(t);o.stop(t+.5)})}

/* ---------- Dial ---------- */
function pol(r,g){var a=g*Math.PI/180;return[(180+r*Math.cos(a)).toFixed(1),(192-r*Math.sin(a)).toFixed(1)]}
function giro(x){return"rotate("+((x-.5)*36-90)+"deg)"}
function dial(fijo){var h='<svg class="dial'+(fijo?" fijo":"")+'" viewBox="0 0 360 214" '+(fijo?'role="img" aria-label="Chistómetro con la nota media"':'role="slider" tabindex="0" aria-label="Tu nota" aria-valuemin="1" aria-valuemax="5"')+'>';
 for(var s=1;s<=5;s++){var a=180-(s-1)*36,b=a-36,p=pol(176,a),q=pol(176,b),r=pol(74,b),t=pol(74,a),u=pol(164,a),w=pol(164,b);
  h+='<path d="M'+p+"A176 176 0 0 1 "+q+"L"+r+"A74 74 0 0 0 "+t+'Z" fill="#fff" stroke="#12307A" stroke-width="3" stroke-linejoin="round"/><path d="M'+pol(169,a-1.2)+"A169 169 0 0 1 "+pol(169,b+1.2)+'" fill="none" stroke="'+COL[s]+'" stroke-width="11"/>'}
 for(s=1;s<=5;s++){var c=pol(127,180-(s-.5)*36);h+='<image class="cara" data-c="'+s+'" href="'+IMG[s]+'" x="'+(c[0]-31)+'" y="'+(c[1]-31.5)+'" width="62" height="63"/>'}
 return h+'<g class="aguja" style="transform-origin:180px 192px;transform:'+giro(fijo?.5:3)+'"><path d="M171 194L180 92L189 194Z" fill="#C4201E" stroke="#15130F" stroke-width="3" stroke-linejoin="round"/></g><circle cx="180" cy="192" r="17" fill="#F2B01E" stroke="#15130F" stroke-width="3"/><circle cx="180" cy="192" r="6" fill="#15130F"/></svg>'}
function ponNota(x,fino){if(x!==previo)toque(x);previo=x;var g=$(".aguja");if(!g)return;g.style.transform=giro(fino||x);V.querySelectorAll(".cara").forEach(function(c){c.classList.toggle("on",+c.dataset.c===x)});var n=$(".nota");if(n)n.textContent=x+" · "+NOTA[x];var b=$("#votar");if(b){b.disabled=x===miVoto;b.textContent=!miVoto?"Votar un "+x:x===miVoto?"Voto enviado":"Cambiar mi voto a un "+x}var d=$(".dial");d.setAttribute("aria-valuenow",x);d.setAttribute("aria-valuetext",x+", "+NOTA[x])}
function mueve(){var d=$(".dial"),on=false;function lee(e,fin){var r=d.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*360-180,y=192-(e.clientY-r.top)/r.height*214;var g=Math.atan2(Math.max(y,0),x)*180/Math.PI,v=Math.min(5.45,Math.max(.55,(180-g)/36+.5)),z=Math.min(5,Math.max(1,Math.round(v)));ponNota(z,fin?z:v)}
 d.addEventListener("pointerdown",function(e){on=true;try{d.setPointerCapture(e.pointerId)}catch(x){}d.classList.add("arrastra");lee(e)});
 d.addEventListener("pointermove",function(e){if(on)lee(e)});function fin(e){if(!on)return;on=false;d.classList.remove("arrastra");e.type==="pointerup"?lee(e,true):ponNota(previo)}
 d.addEventListener("pointerup",fin);d.addEventListener("pointercancel",fin);
 d.addEventListener("keydown",function(e){var k={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];if(k){e.preventDefault();ponNota(Math.min(5,Math.max(1,previo+k)))}})}

/* ---------- Pantallas ---------- */
function gente(fn){return'<ul class="gente">'+S.players.map(function(p){return'<li class="'+(fn&&fn(p)?"ya":"")+'"><span class="ini">'+cara(p.a)+"</span><span>"+esc(p.name)+(p.id===yo.id?" (tú)":"")+"</span></li>"}).join("")+"</ul>"}
function anterior(){if(!S.log.length||!S.votes)return"";var v=S.votes;return'<div class="ant"><p><b>Chiste '+S.n+": "+n1(S.avg)+"</b> · "+NOTA[Math.round(S.avg)]+'</p><ul>'+S.players.filter(function(p){return v[p.id]}).map(function(p){return'<li aria-label="'+esc(p.name)+": "+v[p.id]+'"><span>'+cara(p.a)+'<i style="background:'+COL[v[p.id]]+'">'+v[p.id]+"</i></span></li>"}).join("")+"</ul></div>"}
function quien(){var h=S.players.filter(function(p){return p.id===S.host})[0];return h?esc(h.name):"quien creó la sala"}
var logo='<img class="logo peq" alt="El Chistómetro" src="'+IMG.titulo+'">';
function top(l,k){return'<ol class="lista">'+l.slice(0,k).map(function(x){return'<li><img alt="" src="'+IMG[Math.round(x.avg)]+'"><span class="q"><b>Chiste '+x.n+"</b><small>"+NOTA[Math.round(x.avg)]+'</small></span><span class="v">'+n1(x.avg)+"</span></li>"}).join("")+"</ol>"}
function orden(l){return l.slice().sort(function(a,b){return b.avg-a.avg||a.n-b.n})}
function titulos(){var P={};S.log.forEach(function(l){Object.keys(l.votes).forEach(function(k){var p=P[k]||(P[k]={k:k,s:0,d:0,c:0});p.s+=l.votes[k];p.d+=Math.abs(l.votes[k]-l.avg);p.c++})});
 var q=Object.keys(P).map(function(k){var p=P[k];p.m=p.s/p.c;p.d/=p.c;return p}),o=[];if(!q.length)return o;
 function saca(f,t,d){if(!q.length)return;q.sort(f);var p=q.shift();o.push({k:p.k,t:t,d:d,m:p.m})}
 saca(function(a,b){return b.m-a.m},"La risa más floja","Quien ha puesto las notas más altas");
 saca(function(a,b){return a.m-b.m},"Cara de piedra","Quien ha puesto las notas más bajas");
 saca(function(a,b){return a.d-b.d},"Olfato de sabio","Quien más ha coincidido con el grupo");
 q.sort(function(a,b){return b.m-a.m}).forEach(function(p){o.push({k:p.k,t:"Aprendiz de la risa",d:"Va por buen camino",m:p.m})});return o}

var P={
casa:function(){var s=ls.get("sala"),v=s&&Date.now()-s.ts<HORAS*36e5?s:null,h=(location.hash.match(/^#([A-Za-z]{4})$/)||[])[1]||"",c=Object.keys(marcador).length;
 V.innerHTML='<h1 style="line-height:0"><img class="logo" alt="El Chistómetro" src="'+IMG.titulo+'"></h1><p class="sub">Abrid el libro, leed un chiste<br>y votad a la vez, cada cual con su móvil.</p><div class="duo"><img alt="Wong" src="'+IMG.wong+'"><img alt="Maestro Chang" src="'+IMG.chang+'"></div>'+
 '<div class="marco">'+(v?'<button class="si" id="volver" style="margin-bottom:16px">Volver a la sala '+esc(v.code)+"</button>":"")+
 '<div class="tuyo"><button class="elav" id="elav" type="button" aria-expanded="false" aria-controls="avs">'+cara(yo.a,1)+'Cambiar</button><div><label for="nom">Tu nombre</label><input id="nom" maxlength="14" autocomplete="off" value="'+esc(yo.name)+'"></div></div><div class="avs" id="avs" hidden>'+AV.map(function(x,i){return'<button type="button" data-a="'+i+'" aria-pressed="'+(i===yo.a)+'">'+cara(i,1)+"</button>"}).join("")+"</div>"+
 (h?'<button class="si" id="unir" style="margin-top:14px">Entrar en la sala '+h.toUpperCase()+'</button><input id="cod" type="hidden" value="'+h+'"><div class="o">o</div><button id="crear">Crear otra sala</button>':
 '<button class="si" id="crear" style="margin-top:14px">Crear una sala</button><div class="o">o entra en una</div><div class="fila"><input id="cod" class="cod" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Código" aria-label="Código de la sala"><button id="unir">Entrar</button></div>')+
 '<p class="aviso" role="alert">'+esc(aviso)+"</p></div>"+(c?'<button class="txt" id="marc" style="margin-top:12px">Ver vuestro marcador: '+c+" de 100</button>":"")+'<button class="txt" id="demo" style="margin-top:4px">Probar con jugadores de mentira</button>';
 al("#elav",function(){var g=$("#avs");g.hidden=!g.hidden;$("#elav").setAttribute("aria-expanded",!g.hidden)});
 V.querySelectorAll("#avs button").forEach(function(b){b.addEventListener("click",function(){yo.a=+b.dataset.a;ls.set("avatar",yo.a);V.querySelectorAll("#avs button").forEach(function(c){c.setAttribute("aria-pressed",c===b)});$("#elav .av").src=AV[yo.a][1];$("#elav .av").alt=AV[yo.a][0];$("#avs").hidden=true;$("#elav").setAttribute("aria-expanded",false)})});
 function nom(){yo.name=$("#nom").value.trim();if(!yo.name){$(".aviso").textContent="Escribe tu nombre para jugar.";$("#nom").focus();return false}ls.set("nombre",yo.name);return true}
 al("#crear",function(){if(nom())crea()});
 function u(){if(!nom())return;var c=$("#cod").value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(c)){$(".aviso").textContent="El código tiene 4 letras.";return}entra(c)}
 al("#unir",u);al("#cod",function(e){if(e.key==="Enter")u()},"keydown");al("#marc",function(){pant="marcador";pinta()});
 al("#demo",function(){yo.name=$("#nom").value.trim()||"Wong";demo=true;crea()});
 al("#volver",function(){yo.name=v.name;if(v.anfi&&v.S){if(quiere!==false)musica(true);yo.id=v.id;anfi=true;S=v.S;votos=v.votos||{};miVoto=votos[yo.id]||0;elige=sigue();pant="sala";conecta(function(){red.sub(tH(S.code));red.pub(tS(S.code),S,true)});red.sub(tH(S.code));vigila();pinta();todos()}else entra(v.code,v.id)})},
espera:function(){V.innerHTML=logo+'<h2 style="margin-top:80px">Un momento…</h2><p class="sub">'+(anfi?"Estamos preparando la sala.":"Estamos buscando la sala "+esc(intento)+".")+'</p><div class="pie"><button class="txt" id="no">Cancelar</button></div>';al("#no",function(){casa("")})},
marcador:function(){var l=orden(Object.keys(marcador).map(function(n){return{n:+n,avg:marcador[n].a}})),g="";for(var i=1;i<=TOTAL;i++)g+="<span"+(marcador[i]?' data-s="'+Math.round(marcador[i].a)+'"':"")+">"+i+"</span>";
 V.innerHTML=logo+"<h2>Vuestro marcador</h2><p class=\"sub\">Habéis puntuado "+l.length+' de 100 chistes. El marcador se guarda en este móvil.</p><div class="cien">'+g+'</div><div class="bloque"><h3>Vuestros 10 favoritos</h3>'+top(l,10)+'</div><div class="pie"><button id="atras">Volver</button></div>';al("#atras",function(){pant="casa";pinta()})},
lobby:function(){var url=/^https?:$/.test(location.protocol)&&!demo?location.href.split("#")[0]+"#"+S.code:"",q="";
 if(url&&window.qrcode)try{var k=qrcode(0,"M");k.addData(url);k.make();q='<img class="qr" alt="Código QR para entrar en la sala" src="'+k.createDataURL(6,8)+'">'}catch(e){}
 V.innerHTML=logo+'<div class="marco"><p style="text-align:center;font-weight:700">Código de la sala</p><div class="tecla" aria-label="'+S.code.split("").join(" ")+'">'+S.code.split("").map(function(c){return"<b>"+c+"</b>"}).join("")+"</div>"+(anfi?q+(q?'<p class="sub">Escanead este QR o escribid el código.</p>':'<p class="sub">Los demás móviles entran con este código.</p>')+(url?'<button id="comp" style="margin-top:12px">Enviar invitación</button>':""):"")+'</div><div class="bloque"><h2 data-l="cuantos"></h2><div data-l="gente"></div></div><div class="pie">'+(anfi?'<button class="si" id="ya">Empezar</button>':'<p class="sub">Esperando a que '+quien()+" empiece.</p>")+'<button class="txt" id="sal">Salir de la sala</button></div>';
 al("#ya",elegir);al("#sal",sal);al("#comp",function(){var t="¡Ven a votar chistes! Sala "+S.code+": "+url;if(navigator.share)navigator.share({text:t}).catch(function(){});else navigator.clipboard.writeText(t).then(function(){$("#comp").textContent="Invitación copiada"},function(){$("#comp").textContent=url})})},
pick:function(){V.innerHTML=logo+anterior()+(anfi?'<h2>¿Qué chiste toca?</h2><div class="paso"><button id="men" aria-label="Chiste anterior">−</button><input id="num" type="number" inputmode="numeric" min="1" max="100" aria-label="Número del chiste" value="'+elige+'"><button id="mas" aria-label="Chiste siguiente">+</button></div><button id="az">Sacar uno al azar</button><p class="sub" data-l="rep"></p><div class="pie"><button class="si" id="ir">Leer y votar</button>'+(S.log.length?'<button id="fin">Terminar la partida</button>':"")+'<button class="txt" id="sal">Cerrar la sala</button></div>':'<h2 style="margin-top:34px">'+quien()+' está eligiendo chiste</h2><p class="sub">Ten el libro a mano.</p><div data-l="gente"></div><div class="pie"><button class="txt" id="sal">Salir de la sala</button></div>');
 function pon(n){elige=Math.min(TOTAL,Math.max(1,n||1));$("#num").value=elige;rep()}function rep(){$('[data-l=rep]').textContent=usados()[elige]?"Este chiste ya lo habéis puntuado. Si lo votáis otra vez, contará la nota nueva.":""}
 al("#men",function(){pon(elige-1)});al("#mas",function(){pon(elige+1)});al("#num",function(){elige=Math.min(TOTAL,Math.max(1,parseInt($("#num").value,10)||1));rep()},"input");al("#num",function(){pon(elige)},"change");
 al("#az",function(){var u=usados(),l=[];for(var i=1;i<=TOTAL;i++)if(!u[i])l.push(i);pon(l.length?l[azar(l.length)]:1+azar(TOTAL))});al("#ir",function(){empieza(elige)});al("#fin",acaba);al("#sal",sal);if(anfi)rep()},
vote:function(){V.innerHTML=logo+'<p class="rotulo">CHISTE '+S.n+'</p><p class="sub" style="margin:0">Leedlo en el libro y mueve la aguja.</p>'+dial()+'<p class="nota" aria-live="polite"></p><div class="bloque"><button class="si" id="votar">Votar</button><p class="sub" data-l="faltan" aria-live="polite"></p><div data-l="gente"></div></div><div class="pie">'+(anfi?'<button id="rev">Ver el resultado ya</button>':"")+"</div>";
 mueve();ponNota(miVoto||previo);al("#votar",function(){miVoto=previo;manda();pinta()});al("#rev",revela)},
reveal:function(){var v=S.votes;V.innerHTML=logo+'<p class="rotulo">CHISTE '+S.n+"</p>"+dial(true)+'<p class="media">'+n1(S.avg)+'</p><p class="sub">'+(Object.keys(v).length>1?"Nota media de "+Object.keys(v).length+" votos":"Un solo voto")+'</p><ul class="lista bloque">'+S.players.filter(function(p){return v[p.id]}).sort(function(a,b){return v[b.id]-v[a.id]}).map(function(p){return'<li>'+cara(p.a)+'<span class="q"><b>'+esc(p.name)+"</b><small>"+NOTA[v[p.id]]+'</small></span><img alt="" src="'+IMG[v[p.id]]+'"><span class="v">'+v[p.id]+"</span></li>"}).join("")+'</ul><div class="pie">'+(anfi?'<button class="si" id="sig">Siguiente chiste</button><button id="fin">Terminar la partida</button>':'<p class="sub">'+quien()+" elige ahora el siguiente chiste.</p>")+"</div>";
 var d=$(".dial");d.classList.add("revela");setTimeout(function(){var g=d.querySelector(".aguja");if(g)g.style.transform=giro(S&&S.avg||3);var c=d.querySelector('[data-c="'+Math.round(S?S.avg:3)+'"]');setTimeout(function(){c.classList.add("on")},900)},120);al("#sig",elegir);al("#fin",acaba);if(anfi){var q=VER_NOTA,b=$("#sig");clearInterval(tSig);b.textContent="Siguiente chiste ("+q+")";tSig=setInterval(function(){if(!S||S.phase!=="reveal"){clearInterval(tSig);return}if(--q<=0)elegir();else b.textContent="Siguiente chiste ("+q+")"},1000)}},
end:function(){var t=titulos(),l=orden(S.log),mi=S.players.filter(function(p){return p.id===yo.id})[0],m=t.filter(function(x){return mi&&x.k===mi.name})[0];
 V.innerHTML=logo+'<h2>¡Fin de la partida!</h2><p class="sub">Habéis votado '+S.log.length+(S.log.length===1?" chiste.":" chistes.")+'</p><div class="bloque"><h3>Los títulos de hoy</h3><ul class="lista">'+t.map(function(x){return'<li>'+cara(deNombre(x.k))+'<span class="q"><b>'+esc(x.k)+": "+x.t+"</b><small>"+x.d+"</small></span></li>"}).join("")+'</ul></div><div class="bloque"><h3>Los chistes con mejor nota</h3>'+top(l,5)+'</div><div class="pie">'+(m?'<button class="si" id="dip">Guardar mi diploma</button>':"")+(anfi?'<button id="otra">Jugar otra vez con un código nuevo</button>':'<p class="sub">Si '+quien()+" crea otra partida, entrarás sin hacer nada.</p>")+'<button class="txt" id="sal">Salir</button></div>';
 al("#otra",otra);al("#sal",sal);al("#dip",function(){diploma(m,l[0])})}};
function acaba(){clearInterval(tSig);S.phase="end";emite()}
function vivo(){function p(k,h){var e=$('[data-l='+k+']');if(e&&e.innerHTML!==h)e.innerHTML=h}if(!S)return;
 if(S.phase==="lobby"){p("cuantos",S.players.length===1?"De momento, solo tú":"Ya sois "+S.players.length);p("gente",gente())}
 if(S.phase==="pick")p("gente",gente());
 if(S.phase==="vote"){var f=S.players.length-S.voted.length;p("faltan",miVoto?"Has votado un "+miVoto+". "+(f>0?(f===1?"Falta 1 voto.":"Faltan "+f+" votos."):"¡Ya están todos los votos!"):"Nadie verá tu nota hasta el final.");p("gente",gente(function(q){return S.voted.indexOf(q.id)>=0}));var r=$("#rev");if(r)r.disabled=!S.voted.length;var b=$("#votar");if(miVoto){b.disabled=previo===miVoto;b.textContent=previo===miVoto?"Voto enviado":"Cambiar mi voto a un "+previo}}}
function pinta(){var k=pant==="sala"?S.phase+S.code+S.round:pant+aviso;if(k!==clave||pant!=="sala"){clave=k;(pant==="sala"?P[S.phase]:P[pant])();if(pant==="sala")window.scrollTo(0,0)}if(pant==="sala")vivo();bm.hidden=pant!=="sala";nivel()}
/* ---------- Diploma ---------- */
function diploma(m,mejor){var W=1080,H=1350,c=document.createElement("canvas"),x=c.getContext("2d"),I={},n=0,k=["titulo","wong","chang"],av=AV[deNombre(m.k)][1];c.width=W;c.height=H;
 k.push("av");k.forEach(function(q){I[q]=new Image();I[q].onload=function(){if(++n===4)(document.fonts&&document.fonts.load?Promise.all([document.fonts.load('60px "Pincel"'),document.fonts.load('700 40px "Fira C"')]):Promise.resolve()).then(dib)};I[q].src=q==="av"?av:IMG[q]});
 function t(s,y,f,col,max){x.font=f;x.fillStyle=col;x.textAlign="center";var z=parseFloat(f.match(/(\d+)px/)[1]);while(x.measureText(s).width>(max||900)&&z>24){z-=2;x.font=f.replace(/\d+px/,z+"px")}x.fillText(s,W/2,y)}
 function dib(){x.fillStyle="#FDFAF0";x.fillRect(0,0,W,H);x.strokeStyle="#12307A";x.lineWidth=8;x.strokeRect(30,30,W-60,H-60);x.lineWidth=3;x.strokeRect(46,46,W-92,H-92);
  x.drawImage(I.titulo,190,90,700,700*I.titulo.height/I.titulo.width);t("DIPLOMA OFICIAL",290,'700 40px "Fira C"',"#12307A");t("El Maestro Chang concede a",372,'500 38px "Fira C"',"#5B5A66");t(m.k,476,'96px "Pincel"',"#15130F",860);t("el título de",548,'500 38px "Fira C"',"#5B5A66");t(m.t,650,'84px "Pincel"',"#C4201E",880);
  t("Nota media: "+n1(m.m)+" · Mejor chiste del día: el "+mejor.n+", con un "+n1(mejor.avg),722,'500 34px "Fira C"',"#15130F");
  var h=400,b=1235;x.drawImage(I.wong,90,b-h,h*I.wong.width/I.wong.height,h);x.drawImage(I.chang,W-90-h*I.chang.width/I.chang.height,b-h,h*I.chang.width/I.chang.height,h);x.drawImage(I.av,W/2-120,775,240,240);x.lineWidth=8;x.strokeStyle="#F2B01E";x.beginPath();x.arc(W/2,895,122,0,7);x.stroke();x.fillStyle="#C4201E";x.fillRect(80,b-4,W-160,62);t("«El Chistómetro del Maestro Chang» · En Amazon",b+40,'700 36px "Fira C"',"#fff");
  c.toBlob(function(bl){var f=new File([bl],"diploma-chistometro.png",{type:"image/png"});function baja(){var a=document.createElement("a");a.href=URL.createObjectURL(bl);a.download=f.name;a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},5000)}
   if(navigator.canShare&&navigator.canShare({files:[f]})&&matchMedia("(pointer:coarse)").matches)navigator.share({files:[f]}).catch(function(e){if(e.name!=="AbortError")baja()});else baja()},"image/png")}}
if(!document.title)document.title="El Chistómetro digital";
if(!document.querySelector("meta[name=robots]")){var mr=document.createElement("meta");mr.name="robots";mr.content="noindex";document.head.appendChild(mr)} // quitar al publicar
window.addEventListener("hashchange",function(){if(pant==="casa"){clave="";pinta()}});
pinta();prepara();
})();
